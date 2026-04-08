@echo off
cd /d "%~dp0"
python -m uvicorn backend.server:app --port 8080
pause
