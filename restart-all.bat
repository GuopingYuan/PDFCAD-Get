@echo off
title PDFCAD-Get 服务管理器
echo ================================================
echo  PDFCAD-Get 全服务重启脚本
echo ================================================

echo.
echo [1/4] 清理旧进程...
:: 找到并 kill 占用 8080 的进程
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr "0.0.0.0:8080"') do (
    echo     Kill PID %%a (port 8080)
    taskkill /F /PID %%a >nul 2>&1
)
:: kill 前端 node 进程（只杀自己能杀的）
taskkill /F /IM node.exe >nul 2>&1
echo     Done.

echo.
echo [2/4] 检查 PostgreSQL...
D:\tools\postgresql17\pgsql\bin\pg_ctl.exe status -D D:\tools\postgresql17\data >nul 2>&1
if errorlevel 1 (
    echo     Starting PostgreSQL...
    D:\tools\postgresql17\pgsql\bin\pg_ctl.exe start -D D:\tools\postgresql17\data -l D:\tools\postgresql17\data\pg.log
) else (
    echo     PostgreSQL already running.
)

echo.
echo [3/4] 启动 Redis...
start /B D:\tools\redis\redis-server.exe --port 6379
ping -n 3 127.0.0.1 >nul
echo     Redis started.

echo.
echo [4/4] 启动 Spring Boot 后端...
start /B /D D:\PDFCAD-Get\backend cmd /c "set JAVA_HOME=D:\tools\jdk21\jdk21.0.10_7 && set PATH=%JAVA_HOME%\bin;%PATH% && java -jar target\pdfcad-get-backend-0.1.0-SNAPSHOT.jar > C:\Temp\backend-out.log 2>&1"
echo     Backend starting (may take 15-30s)...

echo.
echo [5/4] 启动前端 Vite...
ping -n 5 127.0.0.1 >nul
start /B /D D:\PDFCAD-Get\frontend cmd /c "npm run dev > C:\Temp\frontend.log 2>&1"
echo     Frontend starting...

echo.
ping -n 15 127.0.0.1 >nul

echo ================================================
echo  服务状态:
for /f "tokens=4,5" %%a in ('netstat -ano 2^>nul ^| findstr "0.0.0.0:8080 \|0.0.0.0:6379 \|127.0.0.1:5432"') do (
    echo     Port %%a  PID %%b
)
echo ================================================
echo  前端: http://localhost:5173
echo  后端: http://localhost:8080/api
echo  Swagger: http://localhost:8080/api/swagger-ui.html
echo ================================================
echo.
pause
