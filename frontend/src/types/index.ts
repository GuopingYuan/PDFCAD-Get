// API 类型定义

export interface Project {
  id: number
  name: string
  bridgeName: string
  bridgeType: string
  totalSpans: number
  status: 'active' | 'archived'
  createdAt: string
  updatedAt: string
  drawingSetCount: number
  conflictCount: number
}

export interface DrawingSet {
  id: number
  projectId: number
  name: string
  uploadAt: string
  processStatus: 'pending' | 'processing' | 'done' | 'failed'
  processProgress: number
  drawingCount: number
  pageCount: number
}

export interface Drawing {
  id: number
  setId: number
  filename: string
  filePath: string
  fileId?: string
  category: 'general' | 'superstructure' | 'substructure' | 'foundation' | 'accessory'
  pageCount: number
  fileSize: number
  titleBlock: TitleBlock
  pdfType: 'vector' | 'scanned' | 'mixed'
}

export interface TitleBlock {
  drawingName: string
  drawingNumber: string
  scale: string
  date: string
  designUnit: string
  specialty: string
}

export interface DrawingPage {
  id: number
  drawingId: number
  pageNumber: number
  thumbnailUrl: string
  pdfUrl?: string
  extractStatus: 'pending' | 'processing' | 'done' | 'failed'
  confidence: number
}

export interface BBox {
  x: number
  y: number
  w: number
  h: number
}

/**
 * 提取到的桥梁工程实体（带 bbox 坐标，用于 PDF 标注定位）
 */
export interface DrawingEntity {
  id: number
  entity_type: string
  entity_name: string
  value: string | number
  unit: string
  raw_text: string
  confidence: number
  source_page: number
  source_drawing_name: string
  drawingId: number
  projectId: number
  /** PDF 坐标系中的位置（PDF点，原点左下角） */
  bbox: BBox
}

export interface BridgeEntity {
  id: number
  projectId: number
  entityType: string
  entityName: string
  value: number
  unit: string
  rawText: string
  sourcePageId: number
  sourcePageNumber: number
  sourceDrawingName: string
  confidence: number
  bbox: BBox
}

/**
 * 工程量数据来源（扩展版，含 bbox 坐标，用于点击跳转 PDF）
 */
export interface DataSource {
  field: string
  value: number | string
  sourcePage: number
  sourceDrawingName: string
  confidence: number
  /** 源图纸数据库 ID（用于加载 PDF） */
  sourceDrawingId?: number
  /** 在 PDF 中的位置（PDF坐标系） */
  bbox?: BBox
}

export interface ConflictItem {
  id: number
  projectId: number
  ruleId: string
  severity: 'ERROR' | 'WARNING' | 'INFO'
  title: string
  description: string
  affectedEntityIds: number[]
  affectedPageIds: number[]
  suggestion: string
  status: 'open' | 'confirmed' | 'ignored'
  reviewerNote: string
  createdAt: string
  affectedEntities?: BridgeEntity[]
}

export interface QuantityItem {
  id: number
  projectId: number
  componentType: string
  itemName: string
  unit: string
  quantity: number
  formula: string
  inputParams: Record<string, unknown>
  dataSources: DataSource[]
  confidence: number
  isManual: boolean
}

export interface ProcessTask {
  taskId: string
  projectId: number
  drawingSetId: number
  status: 'pending' | 'running' | 'completed' | 'failed'
  progress: number
  currentStep: string
  message: string
  startedAt: string
  completedAt?: string
}

export interface PageInfo<T> {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
}

export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

/**
 * PDF 标注信息（用于在 PDF 上高亮显示提取的数据位置）
 */
export interface PdfAnnotation {
  id: string
  pageNum: number
  /** PDF 坐标系 x（原点左下角） */
  x: number
  /** PDF 坐标系 y */
  y: number
  width: number
  height: number
  color: string
  label?: string
  /** 关联的实体/数据字段信息 */
  metadata?: {
    field?: string
    value?: string | number
    unit?: string
    confidence?: number
    entityType?: string
  }
}
