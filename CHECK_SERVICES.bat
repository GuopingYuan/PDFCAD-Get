@echo off
echo Checking service status...
echo.

echo [Backend Mock - Port 8080]
curl -s http://localhost:8080/health
if %errorlevel% equ 0 (
    echo     Status: RUNNING
) else (
    echo     Status: NOT RUNNING
)
echo.

echo [AI Service - Port 18000]
curl -s http://localhost:18000/health
if %errorlevel% equ 0 (
    echo     Status: RUNNING
) else (
    echo     Status: NOT RUNNING
)
echo.

echo [Frontend - Port 5174]
curl -s http://localhost:5174 >nul 2>&1
if %errorlevel% equ 0 (
    echo     Status: RUNNING
) else (
    echo     Status: NOT RUNNING
)
echo.

pause
