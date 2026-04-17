/**
 * OCR 配置接口
 */
export interface OcrConfig {
  // OCR 工具选择
  engine: 'easyocr' | 'paddleocr' | 'ai'  // 未来可扩展

  // EasyOCR 专用参数
  easyocr: {
    // 段落识别：True 时将连续文字合并成大框，False 时每行/每词独立识别
    paragraph: boolean

    // 文字检测阈值：值越小检测越敏感，但会增加假阳性
    // 范围：0.1-0.9，默认 0.4
    text_threshold: number

    // 低质量文字阈值：值越小对模糊文字越宽容
    // 范围：0.05-0.5，默认 0.15
    low_text: number

    // 文字行连接阈值：控制文字行/单词之间的合并
    // 范围：0.1-0.9，默认 0.3
    // - 值小：每行/每词独立识别（小框多，精确但可能断句）
    // - 值大：连续文字合并成大框（大框少，适合段落）
    link_threshold: number

    // 置信度过滤阈值：低于此值的结果被丢弃
    // 注意：paragraph=True 时无置信度，此参数无效
    // 范围：0.0-0.9，默认 0.2
    confidence_threshold: number

    // 渲染倍率：控制 PDF 渲染分辨率
    // 范围：1-5，默认 3
    // - 值小：速度快但小字识别差
    // - 值大：小字识别好但速度慢、内存占用大
    zoom: number

    // 分块策略：是否启用分块裁图识别（处理大图纸）
    enable_tiling: boolean

    // 分块列数：2-5，默认 2
    tile_cols: number

    // 分块行数：2-5，默认 3
    tile_rows: number

    // 分块重叠比例：0-0.5，默认 0.2
    // 值越大分块之间重叠越多，避免边缘文字被切断
    tile_overlap: number

    // 图像预处理：是否启用对比度增强和锐化
    enable_enhance: boolean
  }

  // PaddleOCR 专用参数
  paddleocr: {
    lang: string
    use_gpu: boolean
    det_db_thresh: number
    det_db_box_thresh: number
    det_db_unclip_ratio: number
    rec_algorithm: string
    rec_batch_num: number
    use_dilation: boolean
    confidence_threshold: number
    // 渲染与分块配置（与 easyocr 保持一致）
    zoom: number
    enable_tiling: boolean
    tile_cols: number
    tile_rows: number
    tile_overlap: number
    enable_enhance: boolean
  }

  // AI 专用参数（预留）
  ai: Record<string, unknown>
}

/**
 * 默认 OCR 配置（优化中文识别准确性）
 */
export const DEFAULT_OCR_CONFIG: OcrConfig = {
  engine: 'easyocr',
  easyocr: {
    paragraph: false,
    text_threshold: 0.3,
    low_text: 0.1,
    link_threshold: 0.2,
    confidence_threshold: 0.1,
    zoom: 4,
    enable_tiling: true,
    tile_cols: 3,
    tile_rows: 3,
    tile_overlap: 0.25,
    enable_enhance: true,
  },
  paddleocr: {
    lang: 'ch_sim,en',
    use_gpu: false,
    det_db_thresh: 0.3,
    det_db_box_thresh: 0.5,
    det_db_unclip_ratio: 1.6,
    rec_algorithm: 'SVTR_LCNet',
    rec_batch_num: 6,
    use_dilation: false,
    confidence_threshold: 0.7,
    zoom: 1,
    enable_tiling: false,
    tile_cols: 2,
    tile_rows: 2,
    tile_overlap: 0.1,
    enable_enhance: false,
  },
  ai: {},
}

/**
 * 预设配置模板
 */
export const OCR_PRESETS = {
  // 高精度模式：paragraph=False，每行独立识别，适合精确标注
  high_precision: {
    ...DEFAULT_OCR_CONFIG,
    easyocr: {
      ...DEFAULT_OCR_CONFIG.easyocr,
      paragraph: false,
      link_threshold: 0.15,
      text_threshold: 0.3,
      zoom: 4,
    }
  },

  // 快速模式：paragraph=True，合并成大框，适合快速浏览
  fast: {
    ...DEFAULT_OCR_CONFIG,
    easyocr: {
      ...DEFAULT_OCR_CONFIG.easyocr,
      paragraph: true,
      link_threshold: 0.4,
      text_threshold: 0.5,
      zoom: 2,
      enable_tiling: false,
    }
  },

  // 表格模式：paragraph=True，中等合并，适合表格密集区域
  table: {
    ...DEFAULT_OCR_CONFIG,
    easyocr: {
      ...DEFAULT_OCR_CONFIG.easyocr,
      paragraph: true,
      link_threshold: 0.25,
      text_threshold: 0.35,
      tile_overlap: 0.3,
    }
  },

  // 当前默认配置
  default: DEFAULT_OCR_CONFIG,
}
