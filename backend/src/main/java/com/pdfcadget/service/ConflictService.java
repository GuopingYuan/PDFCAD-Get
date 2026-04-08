package com.pdfcadget.service;

import com.pdfcadget.common.BusinessException;
import com.pdfcadget.dto.ConflictItemDto;
import com.pdfcadget.dto.ConflictUpdateRequest;
import com.pdfcadget.entity.ConflictItem;
import com.pdfcadget.repository.ConflictItemRepository;
import com.pdfcadget.repository.BridgeEntityRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class ConflictService {

    private final ConflictItemRepository conflictItemRepository;
    private final BridgeEntityRepository bridgeEntityRepository;
    private final RestTemplate restTemplate;

    @Value("${app.ai-service.url:http://localhost:8001}")
    private String aiServiceUrl;

    // ==================== 冲突列表查询 ====================

    @Transactional(readOnly = true)
    public Page<ConflictItemDto> listConflicts(Long projectId, String severity,
                                               String status, Pageable pageable) {
        if (severity != null && status != null) {
            return conflictItemRepository.findByProjectIdAndSeverityAndStatus(
                    projectId, severity, status, pageable).map(this::toDto);
        } else if (severity != null) {
            return conflictItemRepository.findByProjectIdAndSeverity(
                    projectId, severity, pageable).map(this::toDto);
        } else if (status != null) {
            return conflictItemRepository.findByProjectIdAndStatus(
                    projectId, status, pageable).map(this::toDto);
        } else {
            return conflictItemRepository.findByProjectId(projectId, pageable).map(this::toDto);
        }
    }

    /**
     * 冲突摘要统计（按严重程度分组）
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getConflictSummary(Long projectId) {
        Map<String, Object> summary = new HashMap<>();
        summary.put("total", conflictItemRepository.countByProjectId(projectId));
        summary.put("critical", conflictItemRepository.countByProjectIdAndSeverity(projectId, "CRITICAL"));
        summary.put("major", conflictItemRepository.countByProjectIdAndSeverity(projectId, "MAJOR"));
        summary.put("minor", conflictItemRepository.countByProjectIdAndSeverity(projectId, "MINOR"));
        summary.put("open", conflictItemRepository.countByProjectIdAndStatus(projectId, "OPEN"));
        summary.put("confirmed", conflictItemRepository.countByProjectIdAndStatus(projectId, "CONFIRMED"));
        summary.put("ignored", conflictItemRepository.countByProjectIdAndStatus(projectId, "IGNORED"));

        // 按规则分类统计
        List<Map<String, Object>> byCategory = conflictItemRepository.countByProjectIdGroupByCategory(projectId);
        summary.put("byCategory", byCategory);
        return summary;
    }

    // ==================== 冲突状态更新 ====================

    @Transactional
    public ConflictItemDto updateConflictStatus(Long conflictId, ConflictUpdateRequest request) {
        ConflictItem conflict = conflictItemRepository.findById(conflictId)
                .orElseThrow(() -> BusinessException.notFound("冲突项不存在: " + conflictId));

        conflict.setStatus(request.getStatus());
        if (request.getComment() != null) {
            conflict.setComment(request.getComment());
        }
        conflict.setUpdatedAt(LocalDateTime.now());
        conflict = conflictItemRepository.save(conflict);
        log.info("Conflict {} status updated to {}", conflictId, request.getStatus());
        return toDto(conflict);
    }

    /**
     * 批量更新冲突状态
     */
    @Transactional
    public int batchUpdateStatus(List<Long> conflictIds, String status) {
        int updated = 0;
        for (Long id : conflictIds) {
            conflictItemRepository.findById(id).ifPresent(c -> {
                c.setStatus(status);
                c.setUpdatedAt(LocalDateTime.now());
                conflictItemRepository.save(c);
            });
            updated++;
        }
        return updated;
    }

    // ==================== 触发检测 ====================

    @Transactional
    public Map<String, Object> runConflictDetection(Long projectId) {
        // 获取项目的所有实体
        List<Map<String, Object>> entities = bridgeEntityRepository
                .findEntityMapsByProjectId(projectId);

        if (entities.isEmpty()) {
            throw BusinessException.badRequest("项目没有已提取的实体数据，请先完成图纸处理");
        }

        // 调用 AI 服务进行冲突检测
        Map<String, Object> payload = new HashMap<>();
        payload.put("project_id", projectId);
        payload.put("entities", entities);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

        try {
            ResponseEntity<Map> response = restTemplate.postForEntity(
                    aiServiceUrl + "/v1/conflict/detect", request, Map.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                saveDetectedConflicts(projectId, response.getBody());
                Map<String, Object> result = new HashMap<>();
                result.put("status", "completed");
                result.put("conflictsFound", conflictItemRepository.countByProjectId(projectId));
                return result;
            }
        } catch (Exception e) {
            log.error("AI conflict detection failed for project {}: {}", projectId, e.getMessage());
            throw BusinessException.badRequest("冲突检测失败: " + e.getMessage());
        }

        return Map.of("status", "failed");
    }

    // ==================== 导出报告 ====================

    public byte[] exportReport(Long projectId, String format) {
        List<ConflictItem> conflicts = conflictItemRepository.findByProjectIdOrderBySeverity(projectId);

        // 调用 AI 服务生成报告
        Map<String, Object> payload = new HashMap<>();
        payload.put("project_id", projectId);
        payload.put("format", format);
        payload.put("conflicts", conflicts.stream().map(this::toMap).toList());

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_OCTET_STREAM));
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

        try {
            ResponseEntity<byte[]> response = restTemplate.postForEntity(
                    aiServiceUrl + "/v1/report/generate", request, byte[].class);
            if (response.getBody() != null) {
                return response.getBody();
            }
        } catch (Exception e) {
            log.error("Report generation failed: {}", e.getMessage());
        }

        // 降级：生成简单文本报告
        return generateFallbackReport(conflicts).getBytes();
    }

    // ==================== 内部方法 ====================

    @SuppressWarnings("unchecked")
    private void saveDetectedConflicts(Long projectId, Map<String, Object> aiResult) {
        // 先清除旧的 OPEN 冲突
        conflictItemRepository.deleteByProjectIdAndStatus(projectId, "OPEN");

        List<Map<String, Object>> conflictList = (List<Map<String, Object>>)
                aiResult.getOrDefault("conflicts", List.of());

        for (Map<String, Object> c : conflictList) {
            ConflictItem conflict = new ConflictItem();
            conflict.setProjectId(projectId);
            conflict.setRuleId((String) c.get("rule_id"));
            conflict.setRuleCategory((String) c.getOrDefault("category", "GEO"));
            conflict.setDescription((String) c.get("description"));
            conflict.setSeverity((String) c.getOrDefault("severity", "MINOR"));
            conflict.setStatus("OPEN");
            conflict.setAffectedEntityIds(c.get("affected_entities") != null
                    ? c.get("affected_entities").toString() : "[]");
            conflict.setExpectedValue((String) c.getOrDefault("expected_value", ""));
            conflict.setActualValue((String) c.getOrDefault("actual_value", ""));
            conflict.setCreatedAt(LocalDateTime.now());
            conflict.setUpdatedAt(LocalDateTime.now());
            conflictItemRepository.save(conflict);
        }
        log.info("Saved {} conflicts for project {}", conflictList.size(), projectId);
    }

    private String generateFallbackReport(List<ConflictItem> conflicts) {
        StringBuilder sb = new StringBuilder();
        sb.append("=== 冲突检测报告 ===\n\n");
        sb.append("总计冲突数: ").append(conflicts.size()).append("\n\n");
        for (ConflictItem c : conflicts) {
            sb.append(String.format("[%s] %s\n", c.getSeverity(), c.getRuleId()));
            sb.append("  描述: ").append(c.getDescription()).append("\n");
            sb.append("  状态: ").append(c.getStatus()).append("\n\n");
        }
        return sb.toString();
    }

    private Map<String, Object> toMap(ConflictItem c) {
        Map<String, Object> m = new HashMap<>();
        m.put("id", c.getId());
        m.put("rule_id", c.getRuleId());
        m.put("description", c.getDescription());
        m.put("severity", c.getSeverity());
        m.put("status", c.getStatus());
        return m;
    }

    private ConflictItemDto toDto(ConflictItem c) {
        ConflictItemDto dto = new ConflictItemDto();
        dto.setId(c.getId());
        dto.setProjectId(c.getProjectId());
        dto.setRuleId(c.getRuleId());
        dto.setRuleCategory(c.getRuleCategory());
        dto.setDescription(c.getDescription());
        dto.setSeverity(c.getSeverity());
        dto.setStatus(c.getStatus());
        dto.setAffectedEntityIds(c.getAffectedEntityIds());
        dto.setExpectedValue(c.getExpectedValue());
        dto.setActualValue(c.getActualValue());
        dto.setComment(c.getComment());
        dto.setCreatedAt(c.getCreatedAt());
        dto.setUpdatedAt(c.getUpdatedAt());
        return dto;
    }
}
