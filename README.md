# PDFCAD-Get 智能审图系统

公路桥梁 PDF 图纸 OCR 识别与智能审图系统。前端 React + TypeScript + Vite，后端 FastAPI + Python，支持 EasyOCR / PaddleOCR 两种 OCR 引擎。

---

## 目录

- [项目结构](#项目结构)
- [环境要求](#环境要求)
- [快速安装](#快速安装)
- [启动服务](#启动服务)
- [OCR 引擎配置](#ocr-引擎配置)
- [近期修改记录](#近期修改记录)
- [故障排查](#故障排查)
- [Docker 部署](#docker-部署)

---

## 项目结构

```
PDFCAD-Get/
├── src/                        # ⭐ 前端源码（React + TypeScript）
│   ├── api/                    # API 客户端
│   │   ├── client.ts           # Axios 封装（超时/重试/去重）
│   │   └── drawing.ts          # 图纸接口封装
│   ├── components/
│   │   ├── PdfViewer.tsx       # PDF 查看器 + 文字块叠加层 ⭐
│   │   ├── EntityPanel.tsx     # 实体列表面板
│   │   ├── UploadZone.tsx      # PDF 上传区域
│   │   └── SettingsPanel.tsx   # OCR 参数设置面板
│   ├── pages/
│   │   └── SmartReview.tsx     # 智能审图主页面
│   ├── stores/
│   │   ├── drawingStore.ts      # 图纸状态（Zustand，含缓存）
│   │   └── settingsStore.ts     # OCR 设置状态
│   └── types/
│       ├── index.ts            # 基础类型（BBox、TextBlock 等）
│       └── ocr.ts              # OCR 配置类型 + 预设
│
├── backend/                    # 后端（FastAPI + Python）
│   ├── server.py               # 主服务入口 ⭐
│   ├── config/
│   │   └── ocr_config.json     # OCR 配置文件
│   ├── ocr/
│   │   └── paddleocr_adapter.py # PaddleOCR v3 适配器
│   ├── uploads/                # 上传文件存储（运行时创建）
│   ├── meta/                   # 元数据 + OCR 缓存（运行时创建）
│   ├── requirements.txt         # Python 依赖
│   ├── Dockerfile              # Docker 构建
│   └── pom.xml                 # Java 后端（备用）
│
├── frontend/                   # Electron 外壳（非开发入口）
│   ├── package.json
│   ├── vite.config.ts          # 端口 5180（Electron 专用）
│   └── electron/
│       ├── main.js             # Electron 主进程
│       └── preload.js          # 预加载脚本
│
├── deploy/                     # Docker 部署配置
│   ├── docker-compose.yml       # 生产环境
│   ├── docker-compose.dev.yml   # 开发环境（只启动基础设施）
│   ├── init-sql/               # 数据库初始化脚本
│   └── nginx/
│       └── nginx.conf          # 反向代理配置
│
├── scripts/                    # 启动脚本
│   ├── dev-start.bat
│   └── dev-start.sh
│
├── vite.config.ts             # ⭐ 前端 Vite 配置（端口 3000，代理 /api → :8080）
├── package.json               # 前端依赖（npm install 用这个）
├── tsconfig.json
└── README.md（本文件）
```

> **注意**：前端开发入口是根目录 `src/`（不是 `frontend/src/`）。前端通过 `vite.config.ts` 代理 `/api` 请求到后端 `:8080`。

---

## 环境要求

| 工具 | 版本 | 说明 |
|------|------|------|
| Node.js | ≥ 18（推荐 20） | 前端构建 |
| npm | 最新版 | 包管理 |
| Python | 3.10 ~ 3.13 | 后端运行 |
| pip | 最新版 | Python 包管理 |
| Git | 任意版本 | 代码拉取 |

**Windows 用户**：确保 Python 和 npm 已加入 PATH。

---

## 快速安装

### 1. 拉取代码

```bash
git clone <仓库地址>
cd PDFCAD-Get
```

### 2. 安装前端依赖

```bash
npm install
```

### 3. 配置 OCR 参数

```bash
cp backend/config/ocr_config.json.example backend/config/ocr_config.json
```

> 首次安装必须执行，否则 OCR 配置为空无法启动识别。可根据需要修改 `ocr_config.json` 中的参数。

### 4. 安装后端依赖

```bash
cd backend
pip install -r requirements.txt
```

如果 `requirements.txt` 中的包安装失败（OCR 引擎依赖），按下方 [OCR 引擎安装](#ocr-引擎安装) 说明操作。

---

## 启动服务

### 方式一：分别启动（推荐开发模式）

**终端 1 — 启动后端**（端口 8080）：

```bash
cd backend
set PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True   # Windows PowerShell
$env:PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK="True"  # 或 PowerShell 7

python server.py
```

> 后端首次启动时 OCR 引擎会初始化（约 20-30 秒），日志显示 `Application startup complete` 即就绪。

**终端 2 — 启动前端**（端口 3000）：

```bash
npm run dev
```

> 前端启动后会自动打开浏览器。

### 方式二：使用启动脚本

```bash
# Windows 双击
scripts\dev-start.bat

# 或手动运行
python scripts\dev-start.sh   # Linux/macOS
```

### 访问地址

| 服务 | 地址 |
|------|------|
| 前端界面 | http://localhost:3000 |
| 后端 API | http://localhost:8080 |
| API 文档 | http://localhost:8080/docs |

---

## OCR 引擎配置

### 当前支持引擎

| 引擎 | 精度 | 速度 | 适用场景 |
|------|------|------|----------|
| **EasyOCR** | ⭐⭐⭐ | ⭐⭐⭐⭐ | 通用，中英文混合 |
| **PaddleOCR v3** | ⭐⭐⭐⭐ | ⭐⭐⭐ | 高精度要求 |

> 默认使用 **PaddleOCR**（`backend/config/ocr_config.json` 中 `engine: "paddleocr"`）。

### OCR 引擎安装

#### EasyOCR

```bash
pip install easyocr torch torchvision
```

#### PaddleOCR v3

```bash
pip install paddlepaddle paddleocr
```

> ⚠️ **Windows + CPU 必读**：必须设置以下环境变量或启动参数，否则会报错 `pir::ArrayAttribute`：
>
> ```powershell
> # 启动后端前设置
> $env:PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK="True"
> # 或在代码中：
> # os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"
> ```
>
> ⚠️ **PaddleOCR v3 参数变化**（与 v2 不兼容）：
> - ~~`use_gpu`~~ → `device='cpu'/'gpu'`
> - ~~`det_db_thresh`~~ → `text_det_thresh`
> - ~~`rec_batch_num`~~ → `text_recognition_batch_size`
> - ~~`det_east_*`, `use_dilation`, `rec_algorithm`, `rec_image_shape`~~ → 已不支持
> - 初始化不再用 `ocr()`，改为 `predict()`

### 切换引擎

前端 → 右上角「⚙️ 设置」→「OCR 引擎」，选择后保存。

### OCR 参数说明

| 参数 | 说明 | 推荐值 |
|------|------|--------|
| `zoom` | 渲染倍率，越大越精确但越慢 | EasyOCR: 2-4；PaddleOCR: 1 |
| `paragraph` | True=合并大框；False=每行独立 | False（精确） |
| `text_threshold` | 文字检测敏感度（越小越灵敏） | 0.3 |
| `confidence_threshold` | 置信度过滤 | 0.1-0.7 |
| `enable_tiling` | 大图纸分块识别 | True（大图纸） |

---

## 近期修改记录

### 2026-04-17 — 文本框缩放错位修复

**问题**：点击识别文字后缩放，文本框 overlay 和 PDF 画面错位。

**根因**：React state 异步导致 overlay 用的 scale 与 canvas 渲染时不一致：
- 缩放时 `userScale` 变 → overlay 立即用新 scale 重绘
- canvas 还没重新渲染（useEffect 异步执行）
- 短暂错位

**修复**（`src/components/PdfViewer.tsx`）：
- 引入 `overlayScale` state + `renderedScaleRef` ref
- canvas 渲染**完成后**才 `setOverlayScale(scale)`，触发 overlay 重绘
- 渲染中 overlay 隐藏（`opacity:0`），避免闪烁
- `pendingScaleRef` 处理连续快速缩放（渲染中新请求不丢失）

**关键代码**：
```typescript
// 渲染完成：更新 overlayScale，overlay 此刻才重绘，与 canvas 严格对齐
renderedScaleRef.current = scale
setOverlayScale(scale)
```

---

## 故障排查

### 端口被占用

```powershell
# 查找占用端口的进程
Get-NetTCPConnection -LocalPort 8080,3000 | Select-Object OwningProcess, LocalPort

# 停止进程（替换 <PID>）
Stop-Process -Id <PID> -Force
```

### 后端启动报错 `ModuleNotFoundError`

```bash
cd backend
pip install -r requirements.txt
```

### PaddleOCR 报错 `pir::ArrayAttribute`

设置环境变量后重试：
```powershell
$env:PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK="True"
python server.py
```

### OCR 识别结果为空

1. 检查 PDF 是否为扫描件（无文字层）→ 勾选「使用 OCR 识别」
2. 降低 `confidence_threshold`（设为 0.1）
3. 尝试切换 OCR 引擎

### 前端无法连接后端

- 确认后端已在 `localhost:8080` 运行
- 确认防火墙未阻止 8080/3000 端口
- 确认 `vite.config.ts` 中代理配置正确

### OCR 识别超时

- 首次 OCR 需要 20-40 秒（模型初始化）
- 在前端设置面板中调整参数（降低 zoom、关闭 tiling）
- 确认 `src/api/client.ts` 中超时配置（当前 180 秒）

---

## Docker 部署

### 开发环境（只启动数据库和缓存）

```bash
cd deploy
docker compose -f docker-compose.dev.yml up -d
```

### 生产环境（完整部署）

```bash
cd deploy
docker compose -f docker-compose.yml up -d
```

> 生产部署包含：PostgreSQL、Redis、MinIO、AI 服务、后端、前端、Nginx 反向代理。

### 构建镜像

```bash
# 后端镜像
cd backend
docker build -t pdfcad-backend .

# AI 服务镜像
cd ai-service
docker build -t pdfcad-ai .
```

---

## 技术栈

| 层 | 技术 |
|----|------|
| 前端框架 | React 18 + TypeScript |
| 构建工具 | Vite 5 |
| 状态管理 | Zustand |
| UI 组件 | Ant Design 5 |
| PDF 渲染 | PDF.js 4 |
| 后端框架 | FastAPI |
| OCR 引擎 | EasyOCR / PaddleOCR v3 |
| PDF 处理 | PyMuPDF |
| 数据验证 | Pydantic v2 |

---

## API 文档

启动后端后访问：http://localhost:8080/docs

主要接口：

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/drawings` | 获取所有图纸 |
| POST | `/api/drawings/upload` | 上传 PDF |
| GET | `/api/drawings/{id}/pages/{n}/blocks` | 获取页面文字块 |
| GET | `/api/drawings/{id}/entities` | 获取全部实体 |
| GET | `/api/drawings/{id}/pdf` | 获取 PDF 文件流 |
| GET | `/api/settings/ocr` | 获取 OCR 配置 |
| POST | `/api/settings/ocr` | 更新 OCR 配置 |
