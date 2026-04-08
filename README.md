# PDFCAD-Get 智能审图系统

一个基于React和FastAPI的PDF图纸智能标注与审图系统。

## 功能特性

- 📄 PDF图纸预览和查看
- 🔍 智能实体识别和标注
- 🏗️ 图纸集管理
- 📊 实体详情展示
- 🎨 多种实体类型支持（尺寸标注、文本、线条、圆形、矩形）

## 技术栈

### 前端
- React 18
- TypeScript
- Vite
- Ant Design
- PDF.js
- Zustand (状态管理)
- React Router
- Axios

### 后端
- FastAPI
- Python 3.8+
- Uvicorn
- Pydantic

## 快速开始

### 安装依赖

#### 后端

```bash
cd backend
pip install -r requirements.txt
```

#### 前端

```bash
npm install
```

### 启动服务

#### 1. 启动后端服务

```bash
cd backend
python server.py
```

后端服务将在 `http://localhost:8080` 启动

#### 2. 启动前端服务

```bash
npm run dev
```

前端服务将在 `http://localhost:3000` 启动

### 访问应用

打开浏览器访问: `http://localhost:3000`

点击导航栏的 "智能审图" 开始使用

## 项目结构

```
pdfcad-get/
├── backend/                 # 后端服务
│   ├── server.py           # FastAPI应用主文件
│   ├── requirements.txt    # Python依赖
│   └── README.md           # 后端文档
├── src/                    # 前端源码
│   ├── api/               # API客户端
│   ├── components/        # React组件
│   │   ├── PdfViewer.tsx          # PDF预览组件
│   │   └── PdfAnnotationViewer.tsx # 带标注的PDF查看器
│   ├── pages/             # 页面组件
│   │   └── SmartReview.tsx        # 智能审图页面
│   ├── stores/            # 状态管理
│   │   └── drawingStore.ts
│   ├── types/             # TypeScript类型定义
│   └── utils/             # 工具函数
├── index.html             # HTML入口
├── package.json           # 前端依赖
├── tsconfig.json          # TypeScript配置
├── vite.config.ts         # Vite配置
└── README.md             # 项目文档
```

## 使用说明

### 智能审图功能

1. 访问 "智能审图" 页面
2. 左侧面板显示可用的图纸集
3. 点击展开图纸集，选择要查看的图纸
4. PDF文件将在右侧显示
5. 页面会自动加载识别到的实体信息
6. 点击实体可查看详细信息
7. 使用翻页按钮查看不同页面

### Mock 数据

系统内置了两个示例项目:

1. **XX市跨河大桥工程**
   - 桥梁施工图第一版
   - 包含总体布置图、主梁结构图

2. **商业综合体项目**
   - 建筑图纸第二版
   - 包含平面布置图

每个图纸都包含预定义的实体数据（尺寸标注、文本、线条、圆形、矩形）

## API 文档

后端API文档: `http://localhost:8080/docs`

主要端点:
- `GET /api/drawing-sets` - 获取所有图纸集
- `GET /api/drawing-sets/{id}` - 获取图纸集详情
- `GET /api/drawing-sets/{set_id}/drawings/{drawing_id}` - 获取图纸详情
- `GET /api/drawing-sets/{set_id}/drawings/{drawing_id}/pages/{page_number}/entities` - 获取页面实体
- `GET /api/drawing-sets/{set_id}/drawings/{drawing_id}/pdf` - 获取PDF文件

## 注意事项

- 后端服务需要先启动，前端才能正常工作
- PDF文件是动态生成的示例文件，实际使用时需要替换为真实PDF
- 实体数据目前是Mock数据，实际应用中需要集成AI识别服务

## 开发计划

- [ ] 集成真实的PDF文件存储
- [ ] 连接AI服务进行实体识别
- [ ] 添加用户认证和权限管理
- [ ] 支持批量导入图纸
- [ ] 添加审图批注功能
- [ ] 实现图纸版本管理

## 许可证

MIT License
