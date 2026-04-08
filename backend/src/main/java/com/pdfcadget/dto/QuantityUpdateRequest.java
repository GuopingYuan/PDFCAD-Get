package com.pdfcadget.dto;

import lombok.Data;
import jakarta.validation.constraints.NotNull;

@Data
public class QuantityUpdateRequest {
    @NotNull(message = "工程量不能为空")
    private Double quantity;
    private String unit;
    private String reason;
}
