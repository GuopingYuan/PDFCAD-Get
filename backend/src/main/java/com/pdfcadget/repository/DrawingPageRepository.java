package com.pdfcadget.repository;

import com.pdfcadget.entity.DrawingPage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DrawingPageRepository extends JpaRepository<DrawingPage, Long> {

    List<DrawingPage> findByDrawingId(Long drawingId);

    List<DrawingPage> findByDrawingIdOrderByPageNumber(Long drawingId);
}
