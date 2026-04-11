# PDFCAD-Get v2.2 本地 Docker 部署指南（Windows）

> ✅ 专为你的本地电脑（Windows 10/11）设计，支持中文路径、PaddleOCR 全能力

## 一、前置要求

| 软件 | 版本 | 下载地址 |
|------|------|-----------|
| **Docker Desktop** | ≥ 4.65 | https://desktop.docker.com/win/main/amd64/Docker%20Desktop%20Installer.exe |
| **Git** | ≥ 2.40 | https://git-scm.com/download/win |
| **VS Code（可选）** | 最新版 | https://code.visualstudio.com/download |

✅ 安装时勾选：
- ✔️ `Add Docker Desktop to PATH`  
- ✔️ `Enable WSL2 Features`  
- ✔️ `Install required Windows components for WSL2`

## 二、克隆项目

```bash
# 打开 PowerShell 或 Git Bash
git clone https://github.com/your-username/pdfcad-get.git
cd pdfcad-get
```

> 💡 提示：若你尚未推送到 GitHub，请先运行 `git init && git add . && git commit -m "v2.2: PaddleOCR + Structure + Graph"`，再推送。

## 三、一键启动（双击即可）

### ✅ 方法 1：使用 `start-pdfcad.bat`（已内置）

1. 双击 `start-pdfcad.bat`（位于项目根目录）
2. 等待 Docker 拉取镜像（首次约 2 分钟）
3. 浏览器自动打开：`http://localhost:5180`

### ✅ 方法 2：手动启动（推荐调试）

```powershell
cd pdfcad-get
# 启动后端和前端容器
docker compose up -d

# 查看状态
docker compose ps
# 应显示：backend Up, frontend Up

# 查看日志（后端）
docker compose logs backend --tail 20

# 查看日志（前端）
docker compose logs frontend --tail 20
```

## 四、访问与验证

| 服务 | 地址 | 成功标志 |
|------|------|------------|
| **API 文档** | `http://localhost:8080/docs` | FastAPI Swagger UI 加载成功 |
| **前端应用** | `http://localhost:5180` | 页面右上角出现「OCR 引擎设置」下拉框 |
| **语义图谱** | 上传图纸后右侧弹出 | 显示 `标题`、`比例`、`视图`、`尺寸标注` |

## 五、常见问题

| 现象 | 解决方案 |
|------|-----------|
| `docker: command not found` | 重启终端，或运行 `& "$env:LOCALAPPDATA\Docker\cli\docker.exe" version` |
| `Port 8080 already in use` | 修改 `docker-compose.yml` 中 `8080:8080` → `8081:8080` |
| `Failed to pull image` | 运行 `docker login`（无需账号，跳过）或检查网络代理 |
| `WSL2 not running` | 打开 Docker Desktop → Settings → General → ✔️ `Use the WSL2 based engine` |

---
**文档生成时间**：2026-04-11 00:08
**适用版本**：PDFCAD-Get v2.2（含 PaddleOCR 结构识别与语义图谱）