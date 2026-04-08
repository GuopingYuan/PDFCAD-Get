@echo off
chcp 65001 > nul
REM =============================================================
REM  PDFCAD-Get 开发环境快速启动脚本（Windows）
REM  用途：一键启动数据库、AI服务、后端、前端
REM =============================================================

echo ======================================
echo   PDFCAD-Get 开发环境启动
echo ======================================

SET SCRIPT_DIR=%~dp0
SET PROJECT_DIR=%SCRIPT_DIR%..

echo [1/4] 启动基础设施（PostgreSQL + Redis）...
cd /d "%PROJECT_DIR%\deploy"
docker compose -f docker-compose.dev.yml up -d
echo   等待数据库就绪...
timeout /t 5 /nobreak > nul

echo [2/4] 启动 AI 服务（FastAPI）...
cd /d "%PROJECT_DIR%\ai-service"
IF NOT EXIST "venv" (
  python -m venv venv
  call venv\Scripts\activate.bat
  pip install -r requirements.txt -q
) ELSE (
  call venv\Scripts\activate.bat
)
start "AI Service" cmd /k "uvicorn main:app --host 0.0.0.0 --port 8001 --reload"

echo [3/4] 启动后端（Spring Boot）...
cd /d "%PROJECT_DIR%\backend"
start "Backend" cmd /k "mvnw.cmd spring-boot:run"
echo   等待后端启动（约30秒）...
timeout /t 30 /nobreak > nul

echo [4/4] 启动前端（Vite）...
cd /d "%PROJECT_DIR%\frontend"
IF NOT EXIST "node_modules" (
  npm install
)
start "Frontend" cmd /k "npm run dev"

echo.
echo ======================================
echo   所有服务已启动！
echo   前端:    http://localhost:5173
echo   后端:    http://localhost:8080
echo   AI服务:  http://localhost:8001
echo   API文档: http://localhost:8080/swagger-ui.html
echo ======================================
echo.
echo 关闭相关命令窗口即可停止对应服务。
pause
