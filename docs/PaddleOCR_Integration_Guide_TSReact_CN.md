# PaddleOCR 平滑集成指南（TypeScript + React + Vite）

> ✅ 面向前端工程师：5 分钟接入，零破坏升级

## 一、核心原则

- 🔁 **复用一切**：不修改 PDF 渲染逻辑、不重写高亮算法、不变更 API 返回结构
- ⚙️ **配置驱动**：引擎切换 = 更新 `ocr_config.json` 或调用 `/api/settings/ocr`
- 🌈 **渐进增强**：PaddleOCR 新能力（结构/图谱）作为「可选插件」，非强制依赖

## 二、前端最小改动（必做）

### 1. 添加引擎切换 UI（`src/components/OCRSettings.tsx`）
```tsx
import { useState, useEffect } from 'react';
import { fetchOCRConfig, updateOCRConfig } from '../api/ocr';

export default function OCRSettings() {
  const [engine, setEngine] = useState<'easyocr' | 'paddleocr'>('easyocr');

  useEffect(() => {
    fetchOCRConfig().then(config => setEngine(config.engine));
  }, []);

  const handleEngineChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newEngine = e.target.value as 'easyocr' | 'paddleocr';
    setEngine(newEngine);
    updateOCRConfig({ engine: newEngine }); // 调用 POST /api/settings/ocr
  };

  return (
    <div className="p-4 border rounded">
      <h3 className="font-bold mb-2">OCR 引擎</h3>
      <select 
        value={engine} 
        onChange={handleEngineChange}
        className="px-3 py-1 border rounded"
      >
        <option value="easyocr">EasyOCR（兼容模式）</option>
        <option value="paddleocr">PaddleOCR（增强模式）</option>
      </select>
      <p className="text-sm text-gray-600 mt-1">
        ✅ 切换后立即生效，无需重启服务
      </p>
    </div>
  );
}
```

### 2. 扩展 OCR API 客户端（`src/api/ocr.ts`）
```ts
// 新增类型
export type OCRConfig = {
  engine: 'easyocr' | 'paddleocr';
  easyocr: { zoom: number; paragraph: boolean }; // 保持原有字段
  paddleocr: { use_gpu: boolean; det_db_unclip_ratio: number }; // 新增字段
};

export async function fetchOCRConfig(): Promise<OCRConfig> {
  const res = await fetch('/api/settings/ocr');
  return res.json();
}

export async function updateOCRConfig(config: Partial<OCRConfig>) {
  await fetch('/api/settings/ocr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
}
```

## 三、利用 PaddleOCR 特性（可选增强）

### ✅ 结构识别可视化（标题栏/尺寸标注高亮）
```tsx
// 在 PDF 渲染组件中
const structure = await fetch(`/api/drawings/${id}/structure`).then(r => r.json());

// 渲染高亮层（叠加在 PDF.js canvas 上）
structure.forEach((block: any) => {
  if (block.type === 'title_block') {
    drawRect(block.bbox, 'blue', '2px solid'); // 蓝色边框
  } else if (block.type === 'dimension') {
    drawRect(block.bbox, 'green', '2px dashed'); // 绿色虚线
  }
});
```

### ✅ 语义图谱侧边栏（`src/components/DrawingGraph.tsx`）
```tsx
export default function DrawingGraph({ drawingId }: { drawingId: string }) {
  const [graph, setGraph] = useState<any>(null);
  
  useEffect(() => {
    fetch(`/api/drawings/${drawingId}/graph`).then(r => r.json()).then(setGraph);
  }, [drawingId]);
  
  if (!graph) return <div>Loading...</div>;
  
  return (
    <div className="p-4 bg-gray-50 rounded">
      <h3 className="font-bold mb-2">📄 图纸语义图谱</h3>
      <div className="space-y-2 text-sm">
        <div><span className="font-medium">标题：</span>{graph.title}</div>
        <div><span className="font-medium">比例：</span>{graph.scale}</div>
        <div><span className="font-medium">视图：</span>{graph.views?.join(', ') || 'N/A'}</div>
        <div><span className="font-medium">关键尺寸：</span>{graph.dimensions?.join(', ') || 'N/A'}</div>
      </div>
    </div>
  );
}
```

## 四、后端代码补丁摘要（已落地）

| 文件 | 关键变更 |
|------|----------|
| `backend/server.py` | `get_ocr_reader()` 支持 `engine: 'paddleocr'`；新增 `/structure`, `/graph` 端点 |
| `backend/config/ocr_config.json` | 默认含 `paddleocr` 全参数，`det_db_unclip_ratio=1.6` 专为 CAD 优化 |
| `backend/ocr/paddleocr_adapter.py` | 完全兼容 EasyOCR 接口，支持 PP-Structure 结构解析 |

---
**指南生成时间**：2026-04-09 08:25
**适用版本**：PDFCAD-Get v2.2（基于 TS+React+Vite）