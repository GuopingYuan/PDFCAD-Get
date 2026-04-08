package com.pdfcadget.controller;

import com.pdfcadget.common.ApiResponse;
import com.pdfcadget.service.DrawingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 内部回调接口（AI 服务回调使用，不对外暴露认证要求）
 */
@RestController
@RequestMapping("/internal")
@RequiredArgsConstructor
public class InternalController {

    private final DrawingService drawingService;

    /**
     * AI 处理任务回调接口
     */
    @PostMapping("/task-callback")
    public ApiResponse<String> taskCallback(@RequestBody Map<String, Object> callbackData) {
        drawingService.handleTaskCallback(callbackData);
        return ApiResponse.success("OK");
    }

    /**
     * 健康检查
     */
    @GetMapping("/health")
    public ApiResponse<Map<String, Object>> health() {
        return ApiResponse.success(Map.of(
                "status", "UP",
                "service", "pdfcadget-backend"
        ));
    }
}
