package com.pdfcadget.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pdfcadget.common.BusinessException;
import com.pdfcadget.dto.*;
import com.pdfcadget.entity.*;
import com.pdfcadget.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class DrawingService {

    private final DrawingSetRepository drawingSetRepository;
    private final DrawingRepository drawingRepository;
    private final DrawingPageRepository drawingPageRepository;
    private final ProjectRepository projectRepository;
    private final BridgeEntityRepository bridgeEntityRepository;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Value("${app.ai-service.url:http://localhost:8001}")
    private String aiServiceUrl;

    @Value("${app.storage.local-path:./uploads}")
    private String storagePath;

    // ==================== 图纸集管理 ====================

    @Transactional(readOnly = true)
    public List<DrawingSetDto> listDrawingSets(Long projectId) {
        return drawingSetRepository.findByProjectIdOrderByCreatedAtDesc(projectId)
                .stream().map(this::toDrawingSetDto).toList();
    }

    @Transactional(readOnly = true)
    public DrawingSetDto getDrawingSet(Long id) {
        DrawingSet ds = drawingSetRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("图纸集不存在: " + id));
        return toDrawingSetDto(ds);
    }

    @Transactional
    public DrawingSetDto createDrawingSet(Long projectId, DrawingSetCreateRequest request) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> BusinessException.notFound("项目不存在: " + projectId));
        DrawingSet ds = new DrawingSet();
        ds.setProject(project);
        ds.setName(request.getName());
        ds.setDescription(request.getDescription());
        ds.setProcessStatus("PENDING");
        ds.setProcessProgress(0);
        ds.setCreatedAt(LocalDateTime.now());
        ds.setUpdatedAt(LocalDateTime.now());
        ds = drawingSetRepository.save(ds);
        return toDrawingSetDto(ds);
    }

    // ==================== 文件上传 ====================

    @Transactional
    public List<DrawingDto> uploadDrawings(Long drawingSetId, MultipartFile[] files) throws IOException {
        DrawingSet ds = drawingSetRepository.findById(drawingSetId)
                .orElseThrow(() -> BusinessException.notFound("图纸集不存在: " + drawingSetId));

        Path uploadDir = Paths.get(storagePath, "drawings", String.valueOf(drawingSetId));
        Files.createDirectories(uploadDir);

        List<Drawing> drawings = new ArrayList<>();
        for (MultipartFile file : files) {
            String originalName = file.getOriginalFilename();
            String savedName = UUID.randomUUID() + "_" + originalName;
            Path filePath = uploadDir.resolve(savedName);
            Files.copy(file.getInputStream(), filePath, StandardCopyOption.REPLACE_EXISTING);

            Drawing drawing = new Drawing();
            drawing.setDrawingSet(ds);
            drawing.setFileName(originalName);
            drawing.setFilePath(filePath.toString());
            drawing.setFileSize(file.getSize());
            drawing.setMimeType(file.getContentType());
            drawing.setPdfType("UNKNOWN");
            drawing.setUploadedAt(LocalDateTime.now());
            drawings.add(drawing);
        }

        List<Drawing> saved = drawingRepository.saveAll(drawings);
        log.info("Uploaded {} drawings to set {}", saved.size(), drawingSetId);
        return saved.stream().map(this::toDrawingDto).toList();
    }

    // ==================== 处理任务 ====================

    @Transactional
    public ProcessTaskDto startProcessing(Long drawingSetId) {
        DrawingSet ds = drawingSetRepository.findById(drawingSetId)
                .orElseThrow(() -> BusinessException.notFound("图纸集不存在: " + drawingSetId));

        if ("PROCESSING".equals(ds.getProcessStatus())) {
            throw BusinessException.badRequest("图纸集正在处理中");
        }

        String taskId = UUID.randomUUID().toString();
        ds.setProcessStatus("PROCESSING");
        ds.setProcessProgress(0);
        ds.setCurrentTaskId(taskId);
        ds.setUpdatedAt(LocalDateTime.now());
        drawingSetRepository.save(ds);

        // 异步发起 AI 处理
        triggerAiProcessing(drawingSetId, taskId);

        ProcessTaskDto task = new ProcessTaskDto();
        task.setTaskId(taskId);
        task.setStatus("PROCESSING");
        task.setProgress(0);
        task.setMessage("处理任务已启动");
        return task;
    }

    @Async
    public void triggerAiProcessing(Long drawingSetId, String taskId) {
        try {
            List<Drawing> drawings = drawingRepository.findByDrawingSetId(drawingSetId);

            // 把 id + 文件路径都传给 AI，统一转为绝对路径避免工作目录不同导致找不到文件
            List<Map<String, Object>> drawingInfos = drawings.stream().map(d -> {
                Map<String, Object> m = new HashMap<>();
                m.put("id", d.getId());
                // 转为绝对路径：若已是绝对路径则直接使用，否则基于当前工作目录解析
                String absPath = java.nio.file.Paths.get(d.getFilePath()).toAbsolutePath().toString();
                m.put("file_path", absPath);
                m.put("file_name", d.getFileName());
                return m;
            }).toList();

            Map<String, Object> payload = new HashMap<>();
            payload.put("task_id", taskId);
            payload.put("drawing_set_id", drawingSetId);
            payload.put("drawings", drawingInfos);
            payload.put("callback_url", "http://localhost:8080/api/internal/task-callback");

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

            ResponseEntity<String> response = restTemplate.postForEntity(
                    aiServiceUrl + "/v1/process/start", request, String.class);

            log.info("AI processing started for task {}: status={}", taskId, response.getStatusCode());
        } catch (Exception e) {
            log.error("Failed to trigger AI processing for task {}: {}", taskId, e.getMessage());
            updateDrawingSetStatus(drawingSetId, "FAILED", 0, e.getMessage());
        }
    }

    @Transactional
    public void handleTaskCallback(Map<String, Object> callbackData) {
        String taskId = (String) callbackData.get("task_id");
        Long drawingSetId = Long.valueOf(callbackData.get("drawing_set_id").toString());
        String status = (String) callbackData.get("status");
        Integer progress = callbackData.containsKey("progress")
                ? Integer.valueOf(callbackData.get("progress").toString()) : 0;

        updateDrawingSetStatus(drawingSetId, status, progress, null);

        // 更新每个图纸的解析结果（pageCount / titleBlock / pdfType）
        if (callbackData.containsKey("drawings")) {
            saveDrawingResults(drawingSetId, callbackData);
        }

        // 如果有页面数据，持久化
        if (callbackData.containsKey("pages")) {
            savePageResults(drawingSetId, callbackData);
        }

        // 如果有实体数据，持久化到 BridgeEntity 表
        if (callbackData.containsKey("entities")) {
            saveEntityResults(drawingSetId, callbackData);
        }

        log.info("Task callback handled: taskId={}, status={}, progress={}", taskId, status, progress);
    }

    @Transactional
    public ProcessTaskDto getTaskStatus(Long drawingSetId) {
        DrawingSet ds = drawingSetRepository.findById(drawingSetId)
                .orElseThrow(() -> BusinessException.notFound("图纸集不存在: " + drawingSetId));

        ProcessTaskDto task = new ProcessTaskDto();
        task.setTaskId(ds.getCurrentTaskId());
        task.setStatus(ds.getProcessStatus());
        task.setProgress(ds.getProcessProgress());
        task.setMessage(getStatusMessage(ds.getProcessStatus(), ds.getProcessProgress()));
        return task;
    }

    // ==================== 内部辅助方法 ====================

    private void updateDrawingSetStatus(Long drawingSetId, String status, Integer progress, String errorMsg) {
        drawingSetRepository.findById(drawingSetId).ifPresent(ds -> {
            ds.setProcessStatus(status);
            ds.setProcessProgress(progress);
            ds.setUpdatedAt(LocalDateTime.now());
            if (errorMsg != null) {
                ds.setDescription(ds.getDescription() != null
                        ? ds.getDescription() + "\n[错误] " + errorMsg
                        : "[错误] " + errorMsg);
            }
            drawingSetRepository.save(ds);
        });
    }

    /** 更新每个图纸的解析结果：pageCount / titleBlock / pdfType / category */
    @SuppressWarnings("unchecked")
    private void saveDrawingResults(Long drawingSetId, Map<String, Object> callbackData) {
        try {
            List<Map<String, Object>> drawingResults =
                    (List<Map<String, Object>>) callbackData.get("drawings");
            for (Map<String, Object> dr : drawingResults) {
                Long drawingId = Long.valueOf(dr.get("id").toString());
                drawingRepository.findById(drawingId).ifPresent(drawing -> {
                    if (dr.containsKey("page_count") && dr.get("page_count") != null) {
                        drawing.setPageCount(Integer.valueOf(dr.get("page_count").toString()));
                    }
                    if (dr.containsKey("pdf_type") && dr.get("pdf_type") != null) {
                        drawing.setPdfType(dr.get("pdf_type").toString());
                    }
                    if (dr.containsKey("category") && dr.get("category") != null) {
                        drawing.setCategory(dr.get("category").toString());
                    }
                    if (dr.containsKey("title_block") && dr.get("title_block") instanceof Map<?, ?> tb) {
                        Map<String, String> titleBlock = new java.util.LinkedHashMap<>();
                        tb.forEach((k, v) -> {
                            if (v != null) titleBlock.put(k.toString(), v.toString());
                        });
                        drawing.setTitleBlock(titleBlock);
                    }
                    // 记录 AI 返回的 error 字段（如果有异常）
                    if (dr.containsKey("error") && dr.get("error") != null) {
                        log.warn("Drawing {} has error from AI service: {}", drawingId, dr.get("error"));
                    }
                    drawingRepository.save(drawing);
                    log.info("Drawing {} updated: pageCount={}, pdfType={}, titleBlock keys={}",
                            drawingId, drawing.getPageCount(), drawing.getPdfType(),
                            drawing.getTitleBlock() != null ? drawing.getTitleBlock().keySet() : "null");
                });
            }
        } catch (Exception e) {
            log.error("Failed to save drawing results: {}", e.getMessage());
        }
    }

    /** 持久化 AI 提取的桥梁实体到 bridge_entities 表 */
    @SuppressWarnings("unchecked")
    private void saveEntityResults(Long drawingSetId, Map<String, Object> callbackData) {
        try {
            List<Map<String, Object>> entities =
                    (List<Map<String, Object>>) callbackData.get("entities");
            // 获取图纸集关联的 projectId
            Long projectId = drawingSetRepository.findById(drawingSetId)
                    .map(ds -> ds.getProject().getId()).orElse(null);
            if (projectId == null) return;

            for (Map<String, Object> e : entities) {
                BridgeEntity entity = new BridgeEntity();
                entity.setProjectId(projectId);
                entity.setEntityType((String) e.getOrDefault("entity_type", "unknown"));
                entity.setEntityName((String) e.getOrDefault("entity_name", ""));
                entity.setValue(e.getOrDefault("value", "").toString());   // value 是 String 类型
                entity.setUnit((String) e.getOrDefault("unit", ""));
                entity.setRawText((String) e.getOrDefault("raw_text", ""));
                entity.setConfidence(Double.valueOf(e.getOrDefault("confidence", 0.8).toString()));
                if (e.containsKey("source_page_id") && e.get("source_page_id") != null) {
                    entity.setSourcePageId(Long.valueOf(e.get("source_page_id").toString()));
                }
                entity.setCreatedAt(java.time.LocalDateTime.now());
                bridgeEntityRepository.save(entity);
            }
            log.info("Saved {} entities for project {}", entities.size(), projectId);
        } catch (Exception e) {
            log.error("Failed to save entity results: {}", e.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    private void savePageResults(Long drawingSetId, Map<String, Object> callbackData) {
        try {
            List<Map<String, Object>> pages = (List<Map<String, Object>>) callbackData.get("pages");
            for (Map<String, Object> pageData : pages) {
                Long drawingId = Long.valueOf(pageData.get("drawing_id").toString());
                drawingRepository.findById(drawingId).ifPresent(drawing -> {
                    DrawingPage page = new DrawingPage();
                    page.setDrawing(drawing);
                    page.setPageNumber(Integer.valueOf(pageData.get("page_number").toString()));
                    page.setRawText((String) pageData.getOrDefault("raw_text", ""));
                    page.setConfidence(pageData.containsKey("confidence")
                            ? Double.valueOf(pageData.get("confidence").toString()) : 0.0);
                    try {
                        if (pageData.containsKey("extracted_data")) {
                            page.setExtractedData(objectMapper.writeValueAsString(pageData.get("extracted_data")));
                        }
                    } catch (Exception e) {
                        log.warn("Failed to serialize extracted_data: {}", e.getMessage());
                    }
                    page.setCreatedAt(LocalDateTime.now());
                    drawingPageRepository.save(page);
                });
            }
        } catch (Exception e) {
            log.error("Failed to save page results: {}", e.getMessage());
        }
    }

    private String getStatusMessage(String status, Integer progress) {
        return switch (status) {
            case "PENDING" -> "等待处理";
            case "PROCESSING" -> String.format("处理中 (%d%%)", progress);
            case "COMPLETED" -> "处理完成";
            case "FAILED" -> "处理失败";
            default -> status;
        };
    }

    private DrawingSetDto toDrawingSetDto(DrawingSet ds) {
        DrawingSetDto dto = new DrawingSetDto();
        dto.setId(ds.getId());
        dto.setProjectId(ds.getProject().getId());
        dto.setName(ds.getName());
        dto.setDescription(ds.getDescription());
        dto.setProcessStatus(ds.getProcessStatus());
        dto.setProcessProgress(ds.getProcessProgress());
        dto.setCurrentTaskId(ds.getCurrentTaskId());
        dto.setCreatedAt(ds.getCreatedAt());
        dto.setUpdatedAt(ds.getUpdatedAt());
        dto.setUploadAt(ds.getCreatedAt());   // 前端期望 uploadAt
        dto.setDrawingCount(drawingRepository.countByDrawingSetId(ds.getId()));
        dto.setPageCount(drawingRepository.sumPageCountByDrawingSetId(ds.getId()));
        return dto;
    }

    @Transactional
    public void deleteDrawingSet(Long id) {
        DrawingSet ds = drawingSetRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("图纸集不存在: " + id));
        drawingSetRepository.delete(ds);
        log.info("DrawingSet {} deleted", id);
    }

    @Transactional(readOnly = true)
    public List<DrawingDto> listDrawings(Long drawingSetId) {
        return drawingRepository.findByDrawingSetId(drawingSetId)
                .stream().map(this::toDrawingDto).toList();
    }

    @Transactional(readOnly = true)
    public DrawingDto getDrawing(Long id) {
        Drawing d = drawingRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("图纸不存在: " + id));
        return toDrawingDto(d);
    }

    @Transactional(readOnly = true)
    public List<DrawingPageDto> getPages(Long drawingId) {
        return drawingPageRepository.findByDrawingIdOrderByPageNumber(drawingId)
                .stream().map(this::toPageDto).toList();
    }

    private DrawingPageDto toPageDto(DrawingPage page) {
        DrawingPageDto dto = new DrawingPageDto();
        dto.setId(page.getId());
        dto.setDrawingId(page.getDrawing().getId());
        dto.setPageNumber(page.getPageNumber());
        dto.setThumbnailPath(page.getThumbnailPath());
        dto.setExtractStatus(page.getExtractStatus());
        dto.setConfidence(page.getConfidence());
        dto.setRawText(page.getRawText());
        dto.setCreatedAt(page.getCreatedAt());
        return dto;
    }

    private DrawingDto toDrawingDto(Drawing d) {
        DrawingDto dto = new DrawingDto();
        dto.setId(d.getId());
        dto.setDrawingSetId(d.getDrawingSet().getId());
        dto.setFilename(d.getFileName());      // 字段名对齐前端 filename
        dto.setFileSize(d.getFileSize());
        dto.setMimeType(d.getMimeType());
        dto.setPdfType(d.getPdfType());
        dto.setCategory(d.getCategory());
        dto.setPageCount(d.getPageCount());
        dto.setTitleBlock(d.getTitleBlock());
        dto.setUploadedAt(d.getUploadedAt());
        return dto;
    }
}
