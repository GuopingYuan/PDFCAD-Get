package com.pdfcadget.repository;

import com.pdfcadget.entity.ConflictItem;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Map;

public interface ConflictItemRepository extends JpaRepository<ConflictItem, Long> {

    Page<ConflictItem> findByProjectId(Long projectId, Pageable pageable);

    Page<ConflictItem> findByProjectIdAndSeverity(Long projectId, String severity, Pageable pageable);

    Page<ConflictItem> findByProjectIdAndStatus(Long projectId, String status, Pageable pageable);

    Page<ConflictItem> findByProjectIdAndSeverityAndStatus(
            Long projectId, String severity, String status, Pageable pageable);

    List<ConflictItem> findByProjectIdOrderBySeverity(Long projectId);

    long countByProjectId(Long projectId);

    long countByStatus(String status);

    long countByProjectIdAndSeverity(Long projectId, String severity);

    long countByProjectIdAndStatus(Long projectId, String status);

    @Query("SELECT c.ruleCategory as category, COUNT(c) as count " +
           "FROM ConflictItem c WHERE c.projectId = :projectId GROUP BY c.ruleCategory")
    List<Map<String, Object>> countByProjectIdGroupByCategory(@Param("projectId") Long projectId);

    @Modifying
    @Query("DELETE FROM ConflictItem c WHERE c.projectId = :projectId AND c.status = :status")
    void deleteByProjectIdAndStatus(@Param("projectId") Long projectId, @Param("status") String status);
}
