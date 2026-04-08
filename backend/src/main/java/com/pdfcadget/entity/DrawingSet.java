package com.pdfcadget.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * 图纸集
 */
@Data
@Entity
@Table(name = "drawing_sets")
public class DrawingSet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @Column(length = 200)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "process_status", length = 20)
    private String processStatus = "PENDING";

    @Column(name = "process_progress")
    private Integer processProgress = 0;

    @Column(name = "current_task_id", length = 100)
    private String currentTaskId;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "drawingSet", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Drawing> drawings = new ArrayList<>();
}
