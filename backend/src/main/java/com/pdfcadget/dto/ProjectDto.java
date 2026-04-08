package com.pdfcadget.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class ProjectDto {
    private Long id;
    private String name;
    private String description;
    private String location;
    private String designUnit;
    private String status;
    private Long drawingSetCount;
    private Long openConflictCount;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
