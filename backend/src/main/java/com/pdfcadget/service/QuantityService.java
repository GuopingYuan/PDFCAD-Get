package com.pdfcadget.service;

import com.pdfcadget.common.BusinessException;
import com.pdfcadget.dto.QuantityItemDto;
import com.pdfcadget.dto.QuantityUpdateRequest;
import com.pdfcadget.entity.BridgeEntity;
import com.pdfcadget.entity.QuantityItem;
import com.pdfcadget.repository.BridgeEntityRepository;
import com.pdfcadget.repository.QuantityItemRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class QuantityService {

    private final QuantityItemRepository quantityItemRepository;
    private final BridgeEntityRepository bridgeEntityRepository;
    private final RestTemplate restTemplate;

    @Value("${app.ai-service.url:http://localhost:8001}")
    private String aiServiceUrl;

    // ==================== 工程量查询 ====================

    @Transactional(readOnly = true)
    public Page<QuantityItemDto> listQuantities(Long projectId, String componentType, Pageable pageable) {
        if (componentType != null) {
            return quantityItemRepository.findByProjectIdAndComponentType(
                    projectId, componentType, pageable).map(this::toDto);
        }
        return quantityItemRepository.findByProjectId(projectId, pageable).map(this::toDto);
    }

    /**
     * 工程量摘要（按构件类型汇总）
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getQuantitySummary(Long projectId) {
        Map<String, Object> summary = new HashMap<>();
        List<Map<String, Object>> byType = quantityItemRepository.sumByComponentType(projectId);
        summary.put("byComponentType", byType);
        summary.put("totalItems", quantityItemRepository.countByProjectId(projectId));

        // 置信度统计
        double avgConfidence = quantityItemRepository.avgConfidenceByProjectId(projectId);
        summary.put("avgConfidence", Math.round(avgConfidence * 100.0) / 100.0);
        summary.put("lowConfidenceCount",
                quantityItemRepository.countByProjectIdAndConfidenceLessThan(projectId, 0.7));
        return summary;
    }

    // ==================== 手动修正 ====================

    @Transactional
    public QuantityItemDto updateQuantity(Long quantityId, QuantityUpdateRequest request) {
        QuantityItem item = quantityItemRepository.findById(quantityId)
                .orElseThrow(() -> BusinessException.notFound("工程量记录不存在: " + quantityId));

        item.setQuantity(request.getQuantity());
        item.setUnit(request.getUnit());
        item.setManualOverride(true);
        item.setOverrideReason(request.getReason());
        item.setUpdatedAt(LocalDateTime.now());
        item = quantityItemRepository.save(item);
        log.info("Quantity {} manually updated to {} {}", quantityId, request.getQuantity(), request.getUnit());
        return toDto(item);
    }

    // ==================== 重新计算 ====================

    @Transactional
    public Map<String, Object> recalculate(Long projectId) {
        // 获取项目实体
        List<BridgeEntity> entities = bridgeEntityRepository.findByProjectId(projectId);
        if (entities.isEmpty()) {
            throw BusinessException.badRequest("项目没有已提取的实体，请先完成图纸处理");
        }

        // 调用 AI 服务重新计算
        List<Map<String, Object>> entityMaps = entities.stream().map(e -> {
            Map<String, Object> m = new HashMap<>();
            m.put("id", e.getId());
            m.put("entity_type", e.getEntityType());
            m.put("entity_name", e.getEntityName());
            m.put("value", e.getValue());
            m.put("unit", e.getUnit());
            m.put("confidence", e.getConfidence());
            return m;
        }).toList();

        Map<String, Object> payload = new HashMap<>();
        payload.put("project_id", projectId);
        payload.put("entities", entityMaps);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

        try {
            ResponseEntity<Map> response = restTemplate.postForEntity(
                    aiServiceUrl + "/v1/quantity/calculate", request, Map.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                saveCalculatedQuantities(projectId, response.getBody());
                Map<String, Object> result = new HashMap<>();
                result.put("status", "completed");
                result.put("itemCount", quantityItemRepository.countByProjectId(projectId));
                return result;
            }
        } catch (Exception e) {
            log.error("Quantity recalculation failed: {}", e.getMessage());
            throw BusinessException.badRequest("工程量计算失败: " + e.getMessage());
        }

        return Map.of("status", "failed");
    }

    // ==================== 导出 Excel ====================

    public byte[] exportExcel(Long projectId) {
        List<QuantityItem> items = quantityItemRepository.findByProjectIdOrderByComponentType(projectId);

        // 优先调用 AI 服务生成带格式的 Excel
        Map<String, Object> payload = new HashMap<>();
        payload.put("project_id", projectId);
        payload.put("quantities", items.stream().map(this::toMap).toList());
        payload.put("export_time", LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setAccept(List.of(MediaType.APPLICATION_OCTET_STREAM));
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

        try {
            ResponseEntity<byte[]> response = restTemplate.postForEntity(
                    aiServiceUrl + "/v1/quantity/export", request, byte[].class);
            if (response.getBody() != null && response.getBody().length > 0) {
                return response.getBody();
            }
        } catch (Exception e) {
            log.warn("AI service Excel export failed, falling back to POI: {}", e.getMessage());
        }

        // 降级：使用 Apache POI 生成 Excel
        return generateExcelWithPoi(items);
    }

    // ==================== 内部方法 ====================

    @SuppressWarnings("unchecked")
    private void saveCalculatedQuantities(Long projectId, Map<String, Object> aiResult) {
        // 清除旧的非手动覆盖数据
        quantityItemRepository.deleteByProjectIdAndManualOverrideFalse(projectId);

        List<Map<String, Object>> quantities = (List<Map<String, Object>>)
                aiResult.getOrDefault("quantities", List.of());

        for (Map<String, Object> q : quantities) {
            QuantityItem item = new QuantityItem();
            item.setProjectId(projectId);
            item.setComponentType((String) q.get("component_type"));
            item.setComponentName((String) q.get("component_name"));
            item.setQuantity(Double.valueOf(q.getOrDefault("quantity", 0).toString()));
            item.setUnit((String) q.getOrDefault("unit", "m³"));
            item.setFormula((String) q.getOrDefault("formula", ""));
            item.setInputParams(q.get("input_params") != null ? q.get("input_params").toString() : "{}");
            item.setDataSources(q.get("data_sources") != null ? q.get("data_sources").toString() : "[]");
            item.setConfidence(Double.valueOf(q.getOrDefault("confidence", 0.8).toString()));
            item.setManualOverride(false);
            item.setCreatedAt(LocalDateTime.now());
            item.setUpdatedAt(LocalDateTime.now());
            quantityItemRepository.save(item);
        }
        log.info("Saved {} quantity items for project {}", quantities.size(), projectId);
    }

    private byte[] generateExcelWithPoi(List<QuantityItem> items) {
        // 使用 Apache POI 创建简单 Excel（依赖已在 pom.xml 中引入）
        try {
            org.apache.poi.xssf.usermodel.XSSFWorkbook workbook =
                    new org.apache.poi.xssf.usermodel.XSSFWorkbook();
            org.apache.poi.ss.usermodel.Sheet sheet = workbook.createSheet("工程量清单");

            // 表头
            org.apache.poi.ss.usermodel.Row header = sheet.createRow(0);
            String[] columns = {"构件类型", "构件名称", "工程量", "单位", "计算公式", "置信度", "是否手动修正"};
            for (int i = 0; i < columns.length; i++) {
                header.createCell(i).setCellValue(columns[i]);
            }

            // 数据行
            int rowNum = 1;
            for (QuantityItem item : items) {
                org.apache.poi.ss.usermodel.Row row = sheet.createRow(rowNum++);
                row.createCell(0).setCellValue(item.getComponentType());
                row.createCell(1).setCellValue(item.getComponentName() != null ? item.getComponentName() : "");
                row.createCell(2).setCellValue(item.getQuantity());
                row.createCell(3).setCellValue(item.getUnit() != null ? item.getUnit() : "m³");
                row.createCell(4).setCellValue(item.getFormula() != null ? item.getFormula() : "");
                row.createCell(5).setCellValue(item.getConfidence());
                row.createCell(6).setCellValue(Boolean.TRUE.equals(item.getManualOverride()) ? "是" : "否");
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            workbook.write(out);
            workbook.close();
            return out.toByteArray();
        } catch (Exception e) {
            log.error("POI Excel generation failed: {}", e.getMessage());
            return new byte[0];
        }
    }

    private Map<String, Object> toMap(QuantityItem item) {
        Map<String, Object> m = new HashMap<>();
        m.put("id", item.getId());
        m.put("component_type", item.getComponentType());
        m.put("component_name", item.getComponentName());
        m.put("quantity", item.getQuantity());
        m.put("unit", item.getUnit());
        m.put("formula", item.getFormula());
        m.put("confidence", item.getConfidence());
        return m;
    }

    private QuantityItemDto toDto(QuantityItem item) {
        QuantityItemDto dto = new QuantityItemDto();
        dto.setId(item.getId());
        dto.setProjectId(item.getProjectId());
        dto.setComponentType(item.getComponentType());
        dto.setComponentName(item.getComponentName());
        dto.setQuantity(item.getQuantity());
        dto.setUnit(item.getUnit());
        dto.setFormula(item.getFormula());
        dto.setInputParams(item.getInputParams());
        dto.setDataSources(item.getDataSources());
        dto.setConfidence(item.getConfidence());
        dto.setManualOverride(item.getManualOverride());
        dto.setOverrideReason(item.getOverrideReason());
        dto.setCreatedAt(item.getCreatedAt());
        dto.setUpdatedAt(item.getUpdatedAt());
        return dto;
    }
}
