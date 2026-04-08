# PDFCAD-Get 快速开始指南

## 📋 项目概述

PDFCAD-Get 是一个基于 FastAPI + React 的 PDF 图纸 OCR 识别系统，支持图纸上传、OCR 识别、文字提取和智能标注。

## 🚀 快速开始

### 环境要求

- **Node.js**: 18+ （推荐 20）
- **Python**: 3.14
- **npm** 或 **yarn**
- **pip**

### 1. 安装依赖

```bash
# 安装前端依赖
cd d:\pdfcad-get
npm install

# 安装后端依赖
cd backend
pip install -r requirements.txt
```

### 2. 启动服务

#### 方法一：使用批处理文件

```bash
# 启动后端服务
cd d:\pdfcad-get
.\start_backend_service.bat

# 启动前端
npm run dev
```

#### 方法二：手动启动

**启动后端**（端口 8080）:
```bash
cd d:\pdfcad-get
python -m uvicorn backend.server:app --port 8080
```

**启动前端**（端口 3000）:
```bash
cd d:\pdfcad-get
npm run dev
```

### 3. 访问应用

- **前端界面**: http://localhost:3000
- **后端 API**: http://localhost:8080
- **API 文档**: http://localhost:8080/docs

## 📁 项目结构

```
pdfcad-get/
├── frontend/          # React 前端
│   └── src/
│       ├── pages/     # 页面组件
│       ├── components/# 通用组件
│       ├── stores/    # 状态管理 (Zustand)
│       ├── api/       # API 客户端
│       └── types/     # TypeScript 类型
│
├── backend/           # FastAPI 后端
│   ├── server.py      # 主服务文件
│   ├── uploads/       # 上传文件 [运行时]
│   ├── meta/          # 元数据 [运行时]
│   └── config/        # 配置文件 [运行时]
│
├── docs/              # 项目文档
└── deploy/            # 部署脚本
```

## 🛠️ 开发说明

### 前端开发

```bash
# 开发模式（热重载）
npm run dev

# 构建生产版本
npm run build

# 预览生产版本
npm run preview
```

### 后端开发

```bash
# 启动开发服务器（自动重载）
cd backend
uvicorn server:app --reload --port 8080

# 测试 API
# 访问 http://localhost:8080/docs
```

## ⚙️ 配置说明

### OCR 配置

OCR 参数可在前端"设置"面板中调整，或通过 API 修改：

```bash
# 获取当前 OCR 配置
curl http://localhost:8080/api/settings/ocr

# 更新 OCR 配置
curl -X POST http://localhost:8080/api/settings/ocr \
  -H "Content-Type: application/json" \
  -d '{...}'
```

### 主要参数

- **paragraph**: 段落识别模式（True=大框，False=小框）
- **zoom**: 渲染倍率（1-5，越高越精确但越慢）
- **text_threshold**: 文字检测阈值（0.1-0.9）
- **link_threshold**: 文字连接阈值（0.1-0.5）

## 📝 功能特性

- ✅ PDF 图纸上传
- ✅ OCR 文字识别（EasyOCR）
- ✅ 智能文字分类（标题、图号、尺寸等）
- ✅ 图框专用识别（右下角区域）
- ✅ 实时标注显示
- ✅ PDF 缩放和导航
- ✅ 图纸元数据提取
- ✅ 可配置 OCR 参数
- ✅ 智能缓存和请求去重

## 🐛 常见问题

### 1. 后端启动失败

**问题**: 端口 8080 被占用

**解决**:
```powershell
# 查找占用端口的进程
Get-NetTCPConnection -LocalPort 8080 | Select-Object OwningProcess

# 停止进程
Stop-Process -Id <进程ID> -Force
```

### 2. OCR 识别慢

**原因**: EasyOCR 首次初始化需要约 20 秒

**解决**: 等待 OCR reader 初始化完成，后续请求会更快

### 3. 前端无法连接后端

**检查**:
- 后端是否正常运行（访问 http://localhost:8080/docs）
- 防火墙是否阻止连接
- 端口是否正确（默认 8080）

### 4. 识别结果不准确

**调整**:
1. 打开"设置"面板
2. 调整 OCR 参数
3. 尝试不同预设（高精度/快速/表格）
4. 增加 `zoom` 值提升小字识别

## 🔄 团队协作

### 提交代码前检查

```bash
# 1. 运行代码检查（如有）
npm run lint

# 2. 测试功能
npm run test

# 3. 构建验证
npm run build
```

### 分支策略

- `main`: 主分支，稳定版本
- `develop`: 开发分支
- `feature/*`: 功能分支
- `bugfix/*`: 修复分支

## 📞 获取帮助

- 查看详细文档: `docs/` 目录
- 查看 API 文档: http://localhost:8080/docs
- 查看项目说明: `README.md`
- 查看项目概览: `PROJECT_OVERVIEW.md`

## 📄 许可证

本项目仅供内部团队使用。

---

**祝开发顺利！** 🎉
