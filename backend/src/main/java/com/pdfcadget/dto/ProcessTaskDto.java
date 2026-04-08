package com.pdfcadget.dto;

import lombok.Data;

@Data
public class ProcessTaskDto {
    private String taskId;
    private String status;
    private Integer progress;
    private String message;
}
