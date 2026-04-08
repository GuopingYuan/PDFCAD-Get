package com.pdfcadget.controller;

import com.pdfcadget.common.ApiResponse;
import com.pdfcadget.dto.*;
import com.pdfcadget.service.DrawingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

@Tag(name = "图纸管理", description = "图纸集与图纸文件管理接口")
@RestController
@RequiredArgsConstructor
public class DrawingController {

    private final DrawingService drawingService;

    // ===== 图纸集 =====

    @Operation(summary = "获取项目下的图纸集列表")
    @GetMapping("/projects/{projectId}/drawing-sets")
    public ResponseEntity<ApiResponse<List<DrawingSetDto>>> listDrawingSets(@PathVariable Long projectId) {
        return ResponseEntity.ok(ApiResponse.success(drawingService.listDrawingSets(projectId)));
    }

    @Operation(summary = "创建图纸集")
    @PostMapping("/projects/{projectId}/drawing-sets")
    public ResponseEntity<ApiResponse<DrawingSetDto>> createDrawingSet(
            @PathVariable Long projectId,
            @Valid @RequestBody DrawingSetCreateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(drawingService.createDrawingSet(projectId, request)));
    }

    @Operation(summary = "删除图纸集")
    @DeleteMapping("/drawing-sets/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteDrawingSet(@PathVariable Long id) {
        drawingService.deleteDrawingSet(id);
        return ResponseEntity.ok(ApiResponse.success());
    }

    @Operation(summary = "上传图纸文件到图纸集")
    @PostMapping("/drawing-sets/{setId}/drawings")
    public ResponseEntity<ApiResponse<List<DrawingDto>>> uploadDrawings(
            @PathVariable Long setId,
            @RequestParam("files") MultipartFile[] files
    ) throws IOException {
        return ResponseEntity.ok(ApiResponse.success(drawingService.uploadDrawings(setId, files)));
    }

    @Operation(summary = "触发图纸集AI处理")
    @PostMapping("/drawing-sets/{setId}/process")
    public ResponseEntity<ApiResponse<ProcessTaskDto>> startProcessing(@PathVariable Long setId) {
        return ResponseEntity.ok(ApiResponse.success(drawingService.startProcessing(setId)));
    }

    // ===== 图纸 =====

    @Operation(summary = "获取图纸集下的图纸列表")
    @GetMapping("/drawing-sets/{setId}/drawings")
    public ResponseEntity<ApiResponse<List<DrawingDto>>> listDrawings(@PathVariable Long setId) {
        return ResponseEntity.ok(ApiResponse.success(drawingService.listDrawings(setId)));
    }

    @Operation(summary = "获取图纸详情")
    @GetMapping("/drawings/{id}")
    public ResponseEntity<ApiResponse<DrawingDto>> getDrawing(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(drawingService.getDrawing(id)));
    }

    @Operation(summary = "获取图纸的所有页面")
    @GetMapping("/drawings/{drawingId}/pages")
    public ResponseEntity<ApiResponse<List<DrawingPageDto>>> getPages(@PathVariable Long drawingId) {
        return ResponseEntity.ok(ApiResponse.success(drawingService.getPages(drawingId)));
    }

    // ===== 任务状态 =====

    @Operation(summary = "获取图纸集处理任务状态")
    @GetMapping("/drawing-sets/{setId}/task-status")
    public ResponseEntity<ApiResponse<ProcessTaskDto>> getTaskStatus(@PathVariable Long setId) {
        return ResponseEntity.ok(ApiResponse.success(drawingService.getTaskStatus(setId)));
    }
}
