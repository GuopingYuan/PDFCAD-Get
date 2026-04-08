package com.pdfcadget.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class ConflictItemDto {
    private Long id;
    private Long projectId;
    private String ruleId;
    private String ruleCategory;
    private String description;
    private String severity;
    private String status;
    private String affectedEntityIds;
    private String expectedValue;
    private String actualValue;
    private String comment;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
