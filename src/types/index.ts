// ─── 坐标 ───────────────────────────────────────────────
export interface BBox {
  x: number       // 距页面左边 (pt，屏幕坐标系)
  y: number       // 距页面上边 (pt)
  width: number
  height: number
}

// ─── 文字块 ───────────────────────────────────────────────
export type BlockCategory = 'title' | 'drawing_no' | 'dimension' | 'annotation' | 'text'

export interface TextBlock {
  id: string
  page: number
  text: string
  bbox: BBox
  font_size: number
  font_name: string
  category: BlockCategory
  confidence?: number  // OCR 置信度（0-1），文字层不返回此字段
}

// ─── 图纸元数据 ──────────────────────────────────────────
export interface DrawingMeta {
  drawing_name: string | null
  drawing_no: string | null
  project_name: string | null
  designer: string | null
  checker: string | null
  date: string | null
  scale: string | null
  extra: Record<string, string>
}

// ─── 图纸信息 ────────────────────────────────────────────
export interface DrawingInfo {
  id: string
  filename: string
  total_pages: number
  file_size: number
  meta: DrawingMeta
  upload_time: string
}

// ─── 实体汇总 ────────────────────────────────────────────
export interface EntitiesResult {
  drawing_id: string
  total: number
  by_category: Record<string, TextBlock[]>
  meta: DrawingMeta
}

// ─── 页面尺寸 ────────────────────────────────────────────
export interface PageSize {
  width: number
  height: number
  page: number
}
