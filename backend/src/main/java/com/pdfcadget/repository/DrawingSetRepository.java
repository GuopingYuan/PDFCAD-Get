package com.pdfcadget.repository;

import com.pdfcadget.entity.DrawingSet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface DrawingSetRepository extends JpaRepository<DrawingSet, Long> {

    List<DrawingSet> findByProjectIdOrderByCreatedAtDesc(Long projectId);

    long countByProjectId(Long projectId);
}
