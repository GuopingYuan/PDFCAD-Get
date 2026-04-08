package com.pdfcadget.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class DrawingPageDto {
    private Long id;
    private Long drawingId;
    private Integer pageNumber;
    private String thumbnailPath;
    private String extractStatus;
    private Double confidence;
    private String rawText;
    private LocalDateTime createdAt;
}
