package com.pdfcadget.repository;

import com.pdfcadget.entity.QuantityItem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Map;

public interface QuantityItemRepository extends JpaRepository<QuantityItem, Long> {

    Page<QuantityItem> findByProjectId(Long projectId, Pageable pageable);

    Page<QuantityItem> findByProjectIdAndComponentType(
            Long projectId, String componentType, Pageable pageable);

    List<QuantityItem> findByProjectIdOrderByComponentType(Long projectId);

    long countByProjectId(Long projectId);

    long countByProjectIdAndConfidenceLessThan(Long projectId, double threshold);

    @Query("SELECT q.componentType as componentType, SUM(q.quantity) as totalQuantity, " +
           "AVG(q.confidence) as avgConfidence, COUNT(q) as itemCount " +
           "FROM QuantityItem q WHERE q.projectId = :projectId GROUP BY q.componentType")
    List<Map<String, Object>> sumByComponentType(@Param("projectId") Long projectId);

    @Query("SELECT AVG(q.confidence) FROM QuantityItem q WHERE q.projectId = :projectId")
    double avgConfidenceByProjectId(@Param("projectId") Long projectId);

    @Modifying
    @Query("DELETE FROM QuantityItem q WHERE q.projectId = :projectId AND q.manualOverride = false")
    void deleteByProjectIdAndManualOverrideFalse(@Param("projectId") Long projectId);
}
