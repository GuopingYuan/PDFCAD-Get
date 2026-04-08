@echo off
chcp 65001 >nul
cls
title Start All Services

echo ====================================
echo  Starting All Services
echo ====================================
echo.

REM Kill old processes
taskkill /F /IM python.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1
timeout /t 2 >nul

echo [1/3] Starting AI Service...
start "AI Service (Port 18000)" cmd /k "cd /d D:\PDFCAD-Get\ai-service && venv\Scripts\python.exe main.py"
timeout /t 3 >nul

echo [2/3] Starting Backend Mock...
start "Backend Mock (Port 8080)" cmd /k "cd /d D:\PDFCAD-Get\backend && python mock_server.py"
timeout /t 2 >nul

echo [3/3] Starting Frontend...
start "Frontend (Port 5174)" cmd /k "cd /d D:\PDFCAD-Get\frontend && npm run dev"

echo.
echo ====================================
echo  All services started!
echo ====================================
echo.
echo Please wait 30-40 seconds for services to initialize...
echo.
echo URLs:
echo   Frontend:    http://localhost:5174
echo   Backend:     http://localhost:8080
echo   AI Service:  http://localhost:18000/docs
echo.
pause
