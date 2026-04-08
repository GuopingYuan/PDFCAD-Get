package com.pdfcadget.repository;

import com.pdfcadget.entity.BridgeEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Map;

public interface BridgeEntityRepository extends JpaRepository<BridgeEntity, Long> {

    List<BridgeEntity> findByProjectId(Long projectId);

    List<BridgeEntity> findByProjectIdAndEntityType(Long projectId, String entityType);

    @Query("SELECT e.entityType as entityType, e.entityName as entityName, " +
           "MAX(e.confidence) as maxConfidence, COUNT(e) as count " +
           "FROM BridgeEntity e WHERE e.projectId = :projectId " +
           "GROUP BY e.entityType, e.entityName")
    List<Map<String, Object>> groupByTypeAndName(@Param("projectId") Long projectId);

    @Query("SELECT new map(e.id as id, e.entityType as entity_type, e.entityName as entity_name, " +
           "e.value as value, e.unit as unit, e.confidence as confidence) " +
           "FROM BridgeEntity e WHERE e.projectId = :projectId")
    List<Map<String, Object>> findEntityMapsByProjectId(@Param("projectId") Long projectId);
}
