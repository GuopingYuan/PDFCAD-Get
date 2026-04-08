package com.pdfcadget.repository;

import com.pdfcadget.entity.Drawing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface DrawingRepository extends JpaRepository<Drawing, Long> {

    List<Drawing> findByDrawingSetId(Long drawingSetId);

    long countByDrawingSetId(Long drawingSetId);

    /** 汇总图纸集所有图纸的总页数（pageCount 为 null 时按 0 算） */
    @Query("SELECT COALESCE(SUM(d.pageCount), 0) FROM Drawing d WHERE d.drawingSet.id = :drawingSetId")
    Long sumPageCountByDrawingSetId(@Param("drawingSetId") Long drawingSetId);
}
