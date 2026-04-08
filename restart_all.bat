@echo off
echo Killing all Python processes...
taskkill /F /IM python.exe >nul 2>&1

echo Waiting for processes to stop...
timeout /t 3 /nobreak >nul

echo Starting Backend Mock (port 8080)...
cd /d D:\PDFCAD-Get\backend
start "Backend Mock" cmd /k "python mock_server.py"

echo Waiting for backend to start...
timeout /t 5 /nobreak >nul

echo Testing backend...
curl -s http://localhost:8080/health

echo.
echo Backend should be running now.
echo Please wait 30 seconds before accessing the frontend.
echo Frontend: http://localhost:5174
pause
