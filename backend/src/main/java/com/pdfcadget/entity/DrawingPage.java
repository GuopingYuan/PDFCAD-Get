package com.pdfcadget.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * 图纸页面（一个 PDF 的单页）
 */
@Data
@Entity
@Table(name = "drawing_pages")
public class DrawingPage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "drawing_id", nullable = false)
    private Drawing drawing;

    @Column(name = "page_number")
    private Integer pageNumber;

    @Column(name = "thumbnail_path", length = 500)
    private String thumbnailPath;

    @Column(name = "extract_status", length = 20)
    private String extractStatus = "pending";

    /** 页面整体置信度（0~1） */
    @Column
    private Double confidence;

    /** 提取的结构化数据（JSON 字符串） */
    @Column(name = "extracted_data", columnDefinition = "TEXT")
    private String extractedData;

    /** 页面原始文本 */
    @Column(name = "raw_text", columnDefinition = "TEXT")
    private String rawText;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
