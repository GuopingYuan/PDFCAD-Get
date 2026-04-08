package com.pdfcadget.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class DrawingSetDto {
    private Long id;
    private Long projectId;
    private String name;
    private String description;
    private String processStatus;
    private Integer processProgress;
    private String currentTaskId;
    private Long drawingCount;
    /** 所有图纸页数之和 */
    private Long pageCount;
    /** 上传/创建时间（前端用 uploadAt 字段） */
    private LocalDateTime uploadAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
