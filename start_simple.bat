@echo off
echo Starting services in background...
echo.

REM Start Backend Mock
cd /d D:\PDFCAD-Get\backend
start /min cmd /c "python mock_server.py"
echo Backend Mock started on port 8080

REM Start AI Service
cd /d D:\PDFCAD-Get\ai-service
start /min cmd /c "venv\Scripts\python.exe main.py"
echo AI Service started on port 18000

REM Start Frontend
cd /d D:\PDFCAD-Get\frontend
start /min cmd /c "npm run dev"
echo Frontend started on port 5174

echo.
echo All services starting...
echo Please wait 30 seconds before accessing:
echo   Frontend: http://localhost:5174
echo   Backend:  http://localhost:8080
echo   AI:       http://localhost:18000
