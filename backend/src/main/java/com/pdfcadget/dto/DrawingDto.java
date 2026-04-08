package com.pdfcadget.dto;

import lombok.Data;
import java.time.LocalDateTime;
import java.util.Map;

@Data
public class DrawingDto {
    private Long id;
    private Long drawingSetId;
    /** 文件名（后端存 fileName，前端用 filename，统一以 filename 暴露） */
    private String filename;
    private Long fileSize;
    private String mimeType;
    private String pdfType;
    /** 分册类型：general/superstructure/substructure/foundation/accessory */
    private String category;
    /** 页数 */
    private Integer pageCount;
    /** 图签信息：drawingName, drawingNumber, scale, date, designUnit, specialty */
    private Map<String, String> titleBlock;
    private LocalDateTime uploadedAt;
}

