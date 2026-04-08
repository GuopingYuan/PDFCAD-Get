@echo off
chcp 65001 >nul
cls
title PDFCAD-Get 一键启动

echo.
echo ====================================
echo  PDFCAD-Get 一键启动
echo ====================================
echo.

REM 检查并清理旧进程
echo [清理] 检查旧进程...
tasklist /FI "IMAGENAME eq python.exe" 2>NUL | find /I /N "python.exe">NUL
if errorlevel 1 (
    echo [OK] 没有旧的后端进程
) else (
    echo [*] 正在停止旧的后端进程...
    taskkill /F /IM python.exe >nul 2>&1
)

tasklist /FI "IMAGENAME eq node.exe" 2>NUL | find /I /N "node.exe">NUL
if errorlevel 1 (
    echo [OK] 没有旧的前端进程
) else (
    echo [*] 正在停止旧的前端进程...
    taskkill /F /IM node.exe >nul 2>&1
)

timeout /t 2 >nul

REM 启动后端服务
echo.
echo [1/2] 正在启动后端服务 (端口 8080)...
cd /d D:\PDFCAD-Get
start "后端服务" cmd /k "python -m uvicorn backend.server:app --port 8080"

REM 等待后端启动
timeout /t 3 >nul

REM 启动前端服务
echo [2/2] 正在启动前端服务 (端口 3000)...
start "前端服务" cmd /k "npm run dev"

echo.
echo ====================================
echo  所有服务已启动!
echo ====================================
echo.
echo 请等待 30-40 秒让服务完全初始化...
echo.
echo 访问地址:
echo   前端:     http://localhost:3000
echo   后端API:  http://localhost:8080
echo   API文档:   http://localhost:8080/docs
echo.
echo 提示:
echo   - 首次 OCR 识别需要约 20-30 秒
echo   - 查看日志可在对应窗口中查看
echo   - 关闭窗口会停止对应服务
echo.
pause
