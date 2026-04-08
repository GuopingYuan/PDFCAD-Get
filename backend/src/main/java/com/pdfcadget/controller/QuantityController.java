package com.pdfcadget.controller;

import com.pdfcadget.common.ApiResponse;
import com.pdfcadget.dto.*;
import com.pdfcadget.service.QuantityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Map;

@Tag(name = "工程量", description = "工程量提取与计算接口")
@RestController
@RequiredArgsConstructor
public class QuantityController {

    private final QuantityService quantityService;

    @Operation(summary = "获取工程量列表")
    @GetMapping("/projects/{projectId}/quantities")
    public ResponseEntity<ApiResponse<?>> list(
            @PathVariable Long projectId,
            @RequestParam(required = false) String componentType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        PageRequest pageable = PageRequest.of(page, size);
        return ResponseEntity.ok(ApiResponse.success(
                quantityService.listQuantities(projectId, componentType, pageable)));
    }

    @Operation(summary = "获取工程量统计摘要")
    @GetMapping("/projects/{projectId}/quantities/summary")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getSummary(@PathVariable Long projectId) {
        return ResponseEntity.ok(ApiResponse.success(quantityService.getQuantitySummary(projectId)));
    }

    @Operation(summary = "手动修正工程量")
    @PutMapping("/quantities/{id}")
    public ResponseEntity<ApiResponse<QuantityItemDto>> update(
            @PathVariable Long id,
            @RequestBody QuantityUpdateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(quantityService.updateQuantity(id, request)));
    }

    @Operation(summary = "触发工程量重新计算")
    @PostMapping("/projects/{projectId}/quantities/calculate")
    public ResponseEntity<ApiResponse<Map<String, Object>>> recalculate(@PathVariable Long projectId) {
        return ResponseEntity.ok(ApiResponse.success(quantityService.recalculate(projectId)));
    }

    @Operation(summary = "导出工程量 Excel")
    @GetMapping("/projects/{projectId}/quantities/export")
    public ResponseEntity<Resource> exportExcel(@PathVariable Long projectId) {
        byte[] excelBytes = quantityService.exportExcel(projectId);
        Resource resource = new ByteArrayResource(excelBytes);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"quantities_" + LocalDate.now() + ".xlsx\"")
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(resource);
    }
}
