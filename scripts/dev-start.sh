#!/bin/bash
# =============================================================
# PDFCAD-Get 开发环境快速启动脚本
# 适用于：macOS / Linux
# 用途：一键启动数据库、AI服务、后端、前端
# =============================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "======================================"
echo "  PDFCAD-Get 开发环境启动"
echo "======================================"

# 检查依赖
command -v docker &>/dev/null || { echo "错误：未安装 Docker"; exit 1; }
command -v java &>/dev/null || { echo "错误：未安装 Java 21+"; exit 1; }
command -v python3 &>/dev/null || { echo "错误：未安装 Python 3.11+"; exit 1; }
command -v node &>/dev/null || { echo "错误：未安装 Node.js"; exit 1; }

echo "[1/4] 启动基础设施（PostgreSQL + Redis）..."
cd "$PROJECT_DIR/deploy"
docker compose -f docker-compose.dev.yml up -d
echo "  等待数据库就绪..."
sleep 5

echo "[2/4] 启动 AI 服务（FastAPI）..."
cd "$PROJECT_DIR/ai-service"
if [ ! -d "venv" ]; then
  python3 -m venv venv
  source venv/bin/activate
  pip install -r requirements.txt -q
else
  source venv/bin/activate
fi
uvicorn main:app --host 0.0.0.0 --port 8001 --reload &
AI_PID=$!
echo "  AI 服务 PID: $AI_PID"

echo "[3/4] 启动后端（Spring Boot）..."
cd "$PROJECT_DIR/backend"
./mvnw spring-boot:run -q &
BACKEND_PID=$!
echo "  后端 PID: $BACKEND_PID"
echo "  等待后端启动..."
sleep 15

echo "[4/4] 启动前端（Vite）..."
cd "$PROJECT_DIR/frontend"
if [ ! -d "node_modules" ]; then
  npm install
fi
npm run dev &
FRONTEND_PID=$!
echo "  前端 PID: $FRONTEND_PID"

echo ""
echo "======================================"
echo "  所有服务已启动！"
echo "  前端:    http://localhost:5173"
echo "  后端:    http://localhost:8080"
echo "  AI服务:  http://localhost:8001"
echo "  API文档: http://localhost:8080/swagger-ui.html"
echo "======================================"
echo ""
echo "按 Ctrl+C 停止所有服务..."

# 等待并在退出时清理
trap "echo '正在停止...'; kill $AI_PID $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
