package com.pdfcadget.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class QuantityItemDto {
    private Long id;
    private Long projectId;
    private String componentType;
    private String componentName;
    private Double quantity;
    private String unit;
    private String formula;
    private String inputParams;
    private String dataSources;
    private Double confidence;
    private Boolean manualOverride;
    private String overrideReason;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
