import { OCRConfig } from '../types/ocr';

// === 类型定义（如不存在则创建） ===
export type OCRConfig = {
  engine: 'easyocr' | 'paddleocr';
  easyocr: {
    zoom: number;
    paragraph: boolean;
  };
  paddleocr: {
    use_gpu: boolean;
    det_db_unclip_ratio: number;
    rec_algorithm: string;
  };
};

// === API 函数 ===
export async function fetchOCRConfig(): Promise<OCRConfig> {
  const res = await fetch('/api/settings/ocr');
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  return res.json();
}

export async function updateOCRConfig(config: Partial<OCRConfig>) {
  const res = await fetch('/api/settings/ocr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
}

// === OCR 文字块类型（保持与后端 TextBlock 一致） ===
export interface TextBlock {
  id: string;
  page: number;
  text: string;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  font_size: number;
  font_name: string;
  category: string;
  confidence: number;
  is_ocr: boolean;
}

// === 获取页面文字块 ===
export async function getPageBlocks(
  drawingId: string,
  pageNumber: number,
  useOcr = false,
  reocr = false
): Promise<TextBlock[]> {
  const url = new URL(`/api/drawings/${drawingId}/pages/${pageNumber}/blocks`, window.location.origin);
  url.searchParams.set('use_ocr', String(useOcr));
  if (reocr) url.searchParams.set('reocr', 'true');
  
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  return res.json();
}

// === 获取结构识别结果 ===
export interface StructureBlock {
  type: string;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  text?: string;
  confidence?: number;
}

export async function getStructure(
  drawingId: string
): Promise<StructureBlock[]> {
  const res = await fetch(`/api/drawings/${drawingId}/structure`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  return res.json();
}

// === 获取语义图谱 ===
export interface DrawingGraph {
  title: string;
  scale: string;
  views: string[];
  dimensions: string[];
  links: Array<{ from: string; to: string; type: string }>;
}

export async function getDrawingGraph(
  drawingId: string
): Promise<DrawingGraph> {
  const res = await fetch(`/api/drawings/${drawingId}/graph`);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  return res.json();
}