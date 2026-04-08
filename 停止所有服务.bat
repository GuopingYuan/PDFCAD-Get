@echo off
chcp 65001 >nul
cls
title 停止所有服务

echo.
echo ====================================
echo  停止所有服务
echo ====================================
echo.

echo [停止] 正在停止后端服务...
taskkill /F /IM python.exe >nul 2>&1
if errorlevel 1 (
    echo [OK] 后端服务未运行
) else (
    echo [OK] 后端服务已停止
)

echo [停止] 正在停止前端服务...
taskkill /F /IM node.exe >nul 2>&1
if errorlevel 1 (
    echo [OK] 前端服务未运行
) else (
    echo [OK] 前端服务已停止
)

echo.
echo ====================================
echo  所有服务已停止!
echo ====================================
echo.
pause
