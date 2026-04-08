package com.pdfcadget.service;

import com.pdfcadget.common.BusinessException;
import com.pdfcadget.dto.ProjectCreateRequest;
import com.pdfcadget.dto.ProjectDto;
import com.pdfcadget.entity.Project;
import com.pdfcadget.repository.ConflictItemRepository;
import com.pdfcadget.repository.DrawingSetRepository;
import com.pdfcadget.repository.ProjectRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final DrawingSetRepository drawingSetRepository;
    private final ConflictItemRepository conflictItemRepository;

    /**
     * 查询项目列表（分页）
     */
    @Transactional(readOnly = true)
    public Page<ProjectDto> listProjects(Pageable pageable) {
        return projectRepository.findAll(pageable).map(this::toDto);
    }

    /**
     * 获取项目详情
     */
    @Transactional(readOnly = true)
    public ProjectDto getProject(Long id) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("项目不存在: " + id));
        return toDto(project);
    }

    /**
     * 创建项目
     */
    @Transactional
    public ProjectDto createProject(ProjectCreateRequest request) {
        Project project = new Project();
        project.setName(request.getName());
        project.setDescription(request.getDescription());
        project.setLocation(request.getLocation());
        project.setDesignUnit(request.getDesignUnit());
        project.setStatus("ACTIVE");
        project.setCreatedAt(LocalDateTime.now());
        project.setUpdatedAt(LocalDateTime.now());
        project = projectRepository.save(project);
        log.info("Created project: id={}, name={}", project.getId(), project.getName());
        return toDto(project);
    }

    /**
     * 更新项目
     */
    @Transactional
    public ProjectDto updateProject(Long id, ProjectCreateRequest request) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("项目不存在: " + id));
        project.setName(request.getName());
        project.setDescription(request.getDescription());
        project.setLocation(request.getLocation());
        project.setDesignUnit(request.getDesignUnit());
        project.setUpdatedAt(LocalDateTime.now());
        project = projectRepository.save(project);
        log.info("Updated project: id={}", id);
        return toDto(project);
    }

    /**
     * 删除项目
     */
    @Transactional
    public void deleteProject(Long id) {
        if (!projectRepository.existsById(id)) {
            throw BusinessException.notFound("项目不存在: " + id);
        }
        projectRepository.deleteById(id);
        log.info("Deleted project: id={}", id);
    }

    /**
     * 获取项目统计信息
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getStats() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalProjects", projectRepository.count());
        stats.put("totalDrawingSets", drawingSetRepository.count());
        stats.put("openConflicts", conflictItemRepository.countByStatus("OPEN"));
        return stats;
    }

    private ProjectDto toDto(Project project) {
        ProjectDto dto = new ProjectDto();
        dto.setId(project.getId());
        dto.setName(project.getName());
        dto.setDescription(project.getDescription());
        dto.setLocation(project.getLocation());
        dto.setDesignUnit(project.getDesignUnit());
        dto.setStatus(project.getStatus());
        dto.setCreatedAt(project.getCreatedAt());
        dto.setUpdatedAt(project.getUpdatedAt());
        // 补充统计字段
        if (project.getId() != null) {
            dto.setDrawingSetCount(drawingSetRepository.countByProjectId(project.getId()));
            dto.setOpenConflictCount(conflictItemRepository.countByProjectIdAndStatus(project.getId(), "OPEN"));
        }
        return dto;
    }
}
