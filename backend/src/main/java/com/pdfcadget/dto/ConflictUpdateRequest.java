package com.pdfcadget.dto;

import lombok.Data;
import jakarta.validation.constraints.NotBlank;

@Data
public class ConflictUpdateRequest {
    @NotBlank(message = "状态不能为空")
    private String status;  // OPEN / CONFIRMED / IGNORED
    private String comment;
}
