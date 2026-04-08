package com.pdfcadget.controller;

import com.pdfcadget.common.ApiResponse;
import com.pdfcadget.dto.*;
import com.pdfcadget.service.ProjectService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Tag(name = "项目管理", description = "桥梁项目 CRUD 接口")
@RestController
@RequestMapping("/projects")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService projectService;

    @Operation(summary = "获取项目列表")
    @GetMapping
    public ResponseEntity<ApiResponse<Page<ProjectDto>>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword
    ) {
        PageRequest pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(ApiResponse.success(projectService.listProjects(pageable)));
    }

    @Operation(summary = "获取项目详情")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ProjectDto>> get(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success(projectService.getProject(id)));
    }

    @Operation(summary = "创建项目")
    @PostMapping
    public ResponseEntity<ApiResponse<ProjectDto>> create(@Valid @RequestBody ProjectCreateRequest request) {
        return ResponseEntity.ok(ApiResponse.success(projectService.createProject(request)));
    }

    @Operation(summary = "更新项目")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ProjectDto>> update(
            @PathVariable Long id,
            @Valid @RequestBody ProjectCreateRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(projectService.updateProject(id, request)));
    }

    @Operation(summary = "删除项目")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        projectService.deleteProject(id);
        return ResponseEntity.ok(ApiResponse.success());
    }
}
