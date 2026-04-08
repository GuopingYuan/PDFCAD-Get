package com.pdfcadget.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/**
 * 工程量记录
 */
@Data
@Entity
@Table(name = "quantity_items")
public class QuantityItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "project_id")
    private Long projectId;

    /** 构件类型：pile / cap / pier / cap_beam / precast_beam / abutment */
    @Column(name = "component_type", length = 100)
    private String componentType;

    @Column(name = "component_name", length = 200)
    private String componentName;

    @Column(length = 20)
    private String unit;

    @Column(name = "quantity")
    private Double quantity;

    @Column(columnDefinition = "TEXT")
    private String formula;

    @Column(name = "input_params", columnDefinition = "TEXT")
    private String inputParams;

    @Column(name = "data_sources", columnDefinition = "TEXT")
    private String dataSources;

    @Column(name = "confidence")
    private Double confidence;

    @Column(name = "manual_override")
    private Boolean manualOverride = false;

    @Column(name = "override_reason", columnDefinition = "TEXT")
    private String overrideReason;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
