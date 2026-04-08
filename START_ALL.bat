@echo off
chcp 65001 > nul
setlocal enabledelayedexpansion

REM 检查是否需要清理旧进程
tasklist /FI "IMAGENAME eq python.exe" 2>NUL | find /I /N "python.exe">NUL
if errorlevel 1 (
    echo [OK] No old Python processes found
) else (
    echo [*] Killing old Python processes...
    taskkill /F /IM python.exe >nul 2>&1
)

tasklist /FI "IMAGENAME eq node.exe" 2>NUL | find /I /N "node.exe">NUL
if errorlevel 1 (
    echo [OK] No old Node processes found
) else (
    echo [*] Killing old Node processes...
    taskkill /F /IM node.exe >nul 2>&1
)

timeout /t 2 >nul

echo.
echo ================================================
echo   PDFCAD-Get System Launcher
echo ================================================
echo.
echo   Starting all services...
echo.

REM 启动主启动脚本
cd /d D:\PDFCAD-Get
python launch_services.py

pause
