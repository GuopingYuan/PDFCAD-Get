package com.pdfcadget.dto;

import lombok.Data;
import jakarta.validation.constraints.NotBlank;

@Data
public class DrawingSetCreateRequest {
    @NotBlank(message = "图纸集名称不能为空")
    private String name;
    private String description;
}
