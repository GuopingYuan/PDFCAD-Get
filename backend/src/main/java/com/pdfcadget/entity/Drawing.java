package com.pdfcadget.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 图纸文件
 */
@Data
@Entity
@Table(name = "drawings")
public class Drawing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "drawing_set_id", nullable = false)
    private DrawingSet drawingSet;

    @Column(name = "file_name", length = 500)
    private String fileName;

    @Column(name = "file_path", length = 500)
    private String filePath;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "mime_type", length = 100)
    private String mimeType;

    /**
     * 分册类型：general/superstructure/substructure/foundation/accessory
     */
    @Column(length = 50)
    private String category;

    @Column(name = "page_count")
    private Integer pageCount;

    /**
     * PDF 类型：vector / scanned / mixed / UNKNOWN
     */
    @Column(name = "pdf_type", length = 20)
    private String pdfType;

    /**
     * 图签信息（JSON）：drawingName, drawingNumber, scale, date, designUnit, specialty
     */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "title_block", columnDefinition = "jsonb")
    private Map<String, String> titleBlock;

    @CreationTimestamp
    @Column(name = "uploaded_at", updatable = false)
    private LocalDateTime uploadedAt;

    @OneToMany(mappedBy = "drawing", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<DrawingPage> pages = new ArrayList<>();
}
