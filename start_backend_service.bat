@echo off
cd /d "c:\Users\lenovo\WorkBuddy\20260316193716"
start /B python -m uvicorn backend.server:app --port 8080 --host 127.0.0.1
