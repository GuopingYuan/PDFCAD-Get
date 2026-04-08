# PDFCAD-Get 后端服务

## 安装依赖

```bash
cd backend
pip install -r requirements.txt
```

## 运行服务

```bash
python server.py
```

或者使用uvicorn:

```bash
uvicorn server:app --reload --port 8080
```

## API 端点

- `GET /` - 服务状态
- `GET /api/drawing-sets` - 获取所有图纸集
- `GET /api/drawing-sets/{id}` - 获取指定图纸集详情
- `GET /api/drawing-sets/{set_id}/drawings/{drawing_id}` - 获取图纸详情
- `GET /api/drawing-sets/{set_id}/drawings/{drawing_id}/pages/{page_number}/entities` - 获取页面实体
- `GET /api/drawing-sets/{set_id}/drawings/{drawing_id}/pdf` - 获取PDF文件

## Mock 数据

服务启动时会初始化两个项目的示例数据:

1. **XX市跨河大桥工程**
   - 图纸集: 桥梁施工图第一版
   - 图纸:
     - 总体布置图.pdf (3页)
     - 主梁结构图.pdf (2页)

2. **商业综合体项目**
   - 图纸集: 建筑图纸第二版
   - 图纸:
     - 平面布置图.pdf (5页)

每个页面都包含示例实体数据（尺寸标注、文本、线条、圆形、矩形）
