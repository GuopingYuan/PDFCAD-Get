export interface OCRConfig {
  engine: 'easyocr' | 'paddleocr';
  easyocr: {
    paragraph: boolean;
    text_threshold: number;
    low_text: number;
    link_threshold: number;
    confidence_threshold: number;
    zoom: number;
    enable_tiling: boolean;
    tile_cols: number;
    tile_rows: number;
    tile_overlap: number;
    enable_enhance: boolean;
  };
  paddleocr: {
    lang: string;
    use_gpu: boolean;
    det_db_thresh: number;
    det_db_box_thresh: number;
    det_db_unclip_ratio: number;
    det_east_score_thresh: number;
    det_east_cover_thresh: number;
    det_east_nms_thresh: number;
    rec_algorithm: string;
    rec_char_dict_path: string | null;
    rec_image_shape: string;
    rec_batch_num: number;
    use_dilation: boolean;
    confidence_threshold: number;
  };
  ai: Record<string, unknown>;
}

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

export interface DrawingGraph {
  title: string;
  scale: string;
  views: string[];
  dimensions: string[];
  links: Array<{ from: string; to: string; type: string }>;
}