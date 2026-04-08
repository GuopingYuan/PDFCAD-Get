package com.pdfcadget.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/**
 * 冲突检测结果
 */
@Data
@Entity
@Table(name = "conflict_items")
public class ConflictItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "project_id")
    private Long projectId;

    /** 规则编号，如 GEO001 */
    @Column(name = "rule_id", length = 50)
    private String ruleId;

    /** 规则分类：GEO / ELV / MAT / QTY */
    @Column(name = "rule_category", length = 20)
    private String ruleCategory;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** 严重程度：CRITICAL / MAJOR / MINOR */
    @Column(length = 20)
    private String severity;

    /** 状态：OPEN / CONFIRMED / IGNORED */
    @Column(length = 20)
    private String status = "OPEN";

    /** 影响的实体 ID 列表（JSON 字符串） */
    @Column(name = "affected_entity_ids", columnDefinition = "TEXT")
    private String affectedEntityIds;

    @Column(name = "expected_value", length = 200)
    private String expectedValue;

    @Column(name = "actual_value", length = 200)
    private String actualValue;

    @Column(columnDefinition = "TEXT")
    private String comment;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
