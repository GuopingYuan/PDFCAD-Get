@echo off
chcp 65001 >nul
cls
title PDFCAD-Get Start Services

echo ====================================
echo  PDFCAD-Get Services
echo ====================================
echo.

REM Create log directory
if not exist logs mkdir logs

REM Install required dependencies
echo [Setup] Installing Python dependencies...
pip install -q python-multipart 2>nul

REM Kill old processes
echo [Cleanup] Killing old processes...
taskkill /F /IM python.exe >logs\cleanup.log 2>&1
taskkill /F /IM node.exe >>logs\cleanup.log 2>&1
timeout /t 2 >nul

echo [1/3] Starting AI Service (Port 18000)...
cd /d D:\PDFCAD-Get\ai-service
start "AI Service" cmd /k "venv\Scripts\python.exe main.py"
timeout /t 3 >nul

echo [2/3] Starting Backend Mock (Port 8080)...
cd /d D:\PDFCAD-Get\backend
start "Backend Mock" cmd /k "python mock_server.py"
timeout /t 2 >nul

echo [3/3] Starting Frontend (Port 5174)...
cd /d D:\PDFCAD-Get\frontend
start "Frontend" cmd /k "npm run dev"

echo.
echo ====================================
echo  Services Started!
echo ====================================
echo.
echo Three windows should open showing the services running.
echo.
echo URLs:
echo   Frontend:    http://localhost:5174
echo   Backend:     http://localhost:8080
echo   AI Service:  http://localhost:18000/docs
echo.
echo Please wait 30-40 seconds for services to fully initialize.
echo.
echo Press any key to close this window (services will continue running)
pause >nul
