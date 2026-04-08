package com.pdfcadget.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * 桥梁实体（从图纸中提取的参数）
 */
@Data
@Entity
@Table(name = "bridge_entities")
public class BridgeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "project_id")
    private Long projectId;

    /** 实体类型，如：pile_diameter, pier_height, span_length, elevation 等 */
    @Column(name = "entity_type", length = 100, nullable = false)
    private String entityType;

    /** 标准化名称，如 "3#墩"、"1跨" */
    @Column(name = "entity_name", length = 200)
    private String entityName;

    /** 数值（文本形式存储，兼容各类数据） */
    @Column(length = 500)
    private String value;

    /** 单位（m, mm, MPa 等） */
    @Column(length = 20)
    private String unit;

    /** 原始文本 */
    @Column(name = "raw_text", length = 500)
    private String rawText;

    @Column(name = "source_page_id")
    private Long sourcePageId;

    /** 置信度 0~1 */
    @Column
    private Double confidence;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
