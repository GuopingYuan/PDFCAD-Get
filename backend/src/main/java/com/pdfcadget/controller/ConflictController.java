package com.pdfcadget.controller;

import com.pdfcadget.common.ApiResponse;
import com.pdfcadget.dto.*;
import com.pdfcadget.service.ConflictService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;

@Tag(name = "智能审图", description = "冲突检测与审查报告接口")
@RestController
@RequiredArgsConstructor
public class ConflictController {

    private final ConflictService conflictService;

    @Operation(summary = "获取项目冲突列表")
    @GetMapping("/projects/{projectId}/conflicts")
    public ResponseEntity<ApiResponse<Page<ConflictItemDto>>> list(
            @PathVariable Long projectId,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by("severity").ascending().and(Sort.by("createdAt").descending()));
        return ResponseEntity.ok(ApiResponse.success(
                conflictService.listConflicts(projectId, severity, status, pageable)));
    }

    @Operation(summary = "获取冲突统计摘要")
    @GetMapping("/projects/{projectId}/conflicts/summary")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getSummary(@PathVariable Long projectId) {
        return ResponseEntity.ok(ApiResponse.success(conflictService.getConflictSummary(projectId)));
    }

    @Operation(summary = "更新冲突状态（确认/忽略）")
    @PutMapping("/conflicts/{id}")
    public ResponseEntity<ApiResponse<ConflictItemDto>> update(
            @PathVariable Long id,
            @RequestBody ConflictUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(conflictService.updateConflictStatus(id, request)));
    }

    @Operation(summary = "运行冲突检测")
    @PostMapping("/projects/{projectId}/conflicts/check")
    public ResponseEntity<ApiResponse<Map<String, Object>>> runCheck(@PathVariable Long projectId) {
        return ResponseEntity.ok(ApiResponse.success(conflictService.runConflictDetection(projectId)));
    }

    @Operation(summary = "导出审查报告 PDF")
    @GetMapping("/projects/{projectId}/conflicts/report")
    public ResponseEntity<Resource> exportReport(
            @PathVariable Long projectId,
            @RequestParam(defaultValue = "pdf") String format) {
        byte[] reportBytes = conflictService.exportReport(projectId, format);
        Resource resource = new ByteArrayResource(reportBytes);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"audit_report_" + LocalDate.now() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(resource);
    }
}
