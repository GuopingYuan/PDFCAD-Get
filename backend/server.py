"""
PDFCAD-Get 后端服务 v2
真实功能：
  - PDF 上传与存储
  - 用 PyMuPDF 提取每页文字块（含坐标 bbox）
  - 解析图名、图号等图纸属性
  - 按关键字分类实体（文字/尺寸标注/标题栏等）
  - 提供 PDF 文件流式下载
"""

import os
import re
import uuid
import json
import shutil
import datetime
from pathlib import Path
from typing import List, Dict, Optional, Any
from urllib.parse import quote

import fitz  # PyMuPDF
import easyocr  # OCR
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import torch
from PIL import Image, ImageFilter, ImageEnhance
import io
import numpy as np

from backend.ocr.paddleocr_adapter import PaddleOCRAdapter

# ── OCR 配置数据模型 ──────────────────────────────────────────
class OcrConfigEasyocr(BaseModel):
    paragraph: bool = False  # 改为 False，每行独立识别，提高准确性
    text_threshold: float = 0.3  # 降低检测阈值，识别更多文字
    low_text: float = 0.1  # 降低低质量文字阈值
    link_threshold: float = 0.2  # 降低连接阈值，避免过度合并
    confidence_threshold: float = 0.1  # 降低置信度阈值
    zoom: int = 4  # 提高渲染倍率到 4x，提升小字识别
    enable_tiling: bool = True
    tile_cols: int = 3  # 增加分块到 3x3
    tile_rows: int = 3
    tile_overlap: float = 0.25  # 增加重叠到 25%
    enable_enhance: bool = True


class OcrConfigPaddleocr(BaseModel):
    lang: str = "ch_sim,en"
    use_gpu: bool = False
    det_db_thresh: float = 0.3
    det_db_box_thresh: float = 0.5
    det_db_unclip_ratio: float = 1.6
    rec_algorithm: str = "SVTR_LCNet"
    rec_char_dict_path: Optional[str] = None
    rec_batch_num: int = 6
    use_dilation: bool = False
    confidence_threshold: float = 0.1
    # 渲染与分块配置（与 easyocr 保持一致）
    zoom: int = 1  # PaddleOCR 模型精度高，不需要放大，zoom=1 可大幅减少处理时间
    enable_tiling: bool = False
    tile_cols: int = 2
    tile_rows: int = 2
    tile_overlap: float = 0.1
    enable_enhance: bool = False


class OcrConfigAi(BaseModel):
    pass  # 预留


class OcrConfig(BaseModel):
    engine: str = "easyocr"
    easyocr: OcrConfigEasyocr = OcrConfigEasyocr()
    paddleocr: OcrConfigPaddleocr = OcrConfigPaddleocr()
    ai: OcrConfigAi = OcrConfigAi()

# ── OCR 初始化（延迟加载，减少启动时间） ────────
_ocr_reader = None

def get_ocr_reader():
    """懒加载 OCR reader，支持多引擎"""
    global _ocr_reader
    if _ocr_reader is None:
        config = get_ocr_config()
        if config.engine == "easyocr":
            _ocr_reader = easyocr.Reader(['ch_sim', 'en'], gpu=False, verbose=False)
        elif config.engine == "paddleocr":
            try:
                lang_val = config.paddleocr.lang
                lang_list = lang_val.split(",") if "," in str(lang_val) else [lang_val]
                _ocr_reader = PaddleOCRAdapter(
                    lang=lang_list,
                    use_gpu=config.paddleocr.use_gpu,
                    det_db_thresh=config.paddleocr.det_db_thresh,
                    det_db_box_thresh=config.paddleocr.det_db_box_thresh,
                    rec_char_dict_path=config.paddleocr.rec_char_dict_path,
                )
            except Exception as e:
                print(f"[OCR] PaddleOCR 初始化失败: {e}，自动切换到 EasyOCR")
                config.engine = "easyocr"
                _ocr_reader = easyocr.Reader(['ch_sim', 'en'], gpu=False, verbose=False)
        else:
            raise ValueError(f"不支持的 OCR 引擎: {config.engine}")
    return _ocr_reader

# ── 目录配置 ──────────────────────────────────────────────
BASE_DIR = Path(__file__).parent
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
META_DIR = BASE_DIR / "meta"
META_DIR.mkdir(exist_ok=True)
CONFIG_DIR = BASE_DIR / "config"
CONFIG_DIR.mkdir(exist_ok=True)

# ── OCR 配置（全局，进程生命周期内有效） ────────────────────
_OCR_CONFIG_FILE = CONFIG_DIR / "ocr_config.json"
DEFAULT_OCR_CONFIG = OcrConfig()

def get_ocr_config() -> OcrConfig:
    """获取 OCR 配置"""
    global DEFAULT_OCR_CONFIG
    return DEFAULT_OCR_CONFIG

def update_ocr_config(config: OcrConfig):
    """更新 OCR 配置并持久化"""
    global DEFAULT_OCR_CONFIG, _OCR_CONFIG_FILE, _ocr_reader
    old_engine = getattr(DEFAULT_OCR_CONFIG, 'engine', None)
    DEFAULT_OCR_CONFIG = config
    with open(_OCR_CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(config.model_dump(), f, ensure_ascii=False, indent=2)
    # 引擎切换时重置缓存的 reader，下次请求时重新初始化
    if old_engine and old_engine != config.engine:
        _ocr_reader = None
        print(f"[配置] OCR 引擎已切换: {old_engine} → {config.engine}，reader 已重置")
    print(f"[配置] OCR 配置已更新: engine={config.engine}, paragraph={config.easyocr.paragraph}")

def load_ocr_config():
    """启动时加载 OCR 配置"""
    global DEFAULT_OCR_CONFIG, _OCR_CONFIG_FILE
    if _OCR_CONFIG_FILE.exists():
        try:
            with open(_OCR_CONFIG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
            DEFAULT_OCR_CONFIG = OcrConfig(**data)
            print(f"[配置] 已加载 OCR 配置: engine={DEFAULT_OCR_CONFIG.engine}")
        except Exception as e:
            print(f"[配置] 加载 OCR 配置失败，使用默认配置: {e}")
            DEFAULT_OCR_CONFIG = OcrConfig()
    else:
        DEFAULT_OCR_CONFIG = OcrConfig()
        # 保存默认配置
        with open(_OCR_CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(DEFAULT_OCR_CONFIG.model_dump(), f, ensure_ascii=False, indent=2)

# ── FastAPI 应用 ──────────────────────────────────────────
app = FastAPI(title="PDFCAD-Get API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Pydantic 数据模型 ─────────────────────────────────────

class BBox(BaseModel):
    x: float       # 距页面左边 (px, PDF 坐标系已转换为屏幕坐标)
    y: float       # 距页面上边 (px)
    width: float
    height: float

class TextBlock(BaseModel):
    """页面内一个文字块"""
    id: str
    page: int
    text: str
    bbox: BBox
    font_size: float
    font_name: str
    category: str   # 'title' | 'drawing_no' | 'dimension' | 'annotation' | 'text'
    confidence: float = 1.0  # OCR 置信度，文字层默认 1.0
    is_ocr: bool = False  # 标识是否来自 OCR 识别

class DrawingMeta(BaseModel):
    """从图纸标题栏提取的元数据"""
    drawing_name: Optional[str] = None   # 图名
    drawing_no: Optional[str] = None     # 图号
    project_name: Optional[str] = None  # 工程名称
    designer: Optional[str] = None       # 设计人
    checker: Optional[str] = None        # 校核人
    date: Optional[str] = None           # 日期
    scale: Optional[str] = None          # 比例
    extra: Dict[str, str] = {}

class DrawingInfo(BaseModel):
    id: str
    filename: str           # 原始文件名
    total_pages: int
    file_size: int          # bytes
    meta: DrawingMeta
    upload_time: str

# ── 内存存储（进程生命周期内有效） ──────────────────────────
# { drawing_id: DrawingInfo }
DRAWINGS_DB: Dict[str, DrawingInfo] = {}

# OCR 结果缓存 { drawing_id: { page_number: List[TextBlock] } }
OCR_CACHE: Dict[str, Dict[int, List[TextBlock]]] = {}

# ── 工具函数 ──────────────────────────────────────────────

def save_drawing_meta(drawing_info: "DrawingInfo"):
    """将图纸元数据持久化到 JSON 文件"""
    meta_path = META_DIR / f"{drawing_info.id}.json"
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(drawing_info.model_dump(), f, ensure_ascii=False, indent=2)


def save_ocr_cache(drawing_id: str, page_number: int, blocks: List[TextBlock]):
    """将 OCR 结果持久化到 JSON 文件"""
    ocr_dir = META_DIR / "ocr_cache"
    ocr_dir.mkdir(exist_ok=True)
    cache_path = ocr_dir / f"{drawing_id}_page{page_number}.json"

    # 转换为可序列化的字典
    blocks_data = [b.model_dump() for b in blocks]
    with open(cache_path, "w", encoding="utf-8") as f:
        json.dump(blocks_data, f, ensure_ascii=False, indent=2)

    print(f"[缓存] 已保存 OCR 结果: {drawing_id} - 页面 {page_number} ({len(blocks)} 块)")


def load_ocr_cache(drawing_id: str, page_number: int) -> Optional[List[TextBlock]]:
    """从磁盘加载 OCR 结果"""
    ocr_dir = META_DIR / "ocr_cache"
    cache_path = ocr_dir / f"{drawing_id}_page{page_number}.json"

    if not cache_path.exists():
        return None

    try:
        with open(cache_path, "r", encoding="utf-8") as f:
            blocks_data = json.load(f)
        blocks = [TextBlock(**b) for b in blocks_data]
        print(f"[缓存] 已加载 OCR 结果: {drawing_id} - 页面 {page_number} ({len(blocks)} 块)")
        return blocks
    except Exception as e:
        print(f"[缓存] 加载失败 {drawing_id} - 页面 {page_number}: {e}")
        return None


def clear_ocr_cache(drawing_id: str, page_number: Optional[int] = None):
    """清除 OCR 缓存"""
    ocr_dir = META_DIR / "ocr_cache"

    if page_number is not None:
        # 清除指定页面
        cache_path = ocr_dir / f"{drawing_id}_page{page_number}.json"
        if cache_path.exists():
            cache_path.unlink()
            print(f"[缓存] 已清除: {drawing_id} - 页面 {page_number}")
    else:
        # 清除整个图纸的所有缓存
        for cache_file in ocr_dir.glob(f"{drawing_id}_page*.json"):
            cache_file.unlink()
            print(f"[缓存] 已清除: {cache_file.name}")


def load_all_drawings() -> Dict[str, "DrawingInfo"]:
    """
    启动时从 meta/ 目录恢复所有图纸元数据。
    自动清理 PDF 文件已丢失的无效记录。
    """
    db: Dict[str, "DrawingInfo"] = {}
    cleaned = 0
    for meta_file in META_DIR.glob("*.json"):
        drawing_id = meta_file.stem
        pdf_path = UPLOAD_DIR / f"{drawing_id}.pdf"
        if not pdf_path.exists():
            # PDF 文件已不存在，删除无效元数据
            meta_file.unlink(missing_ok=True)
            cleaned += 1
            print(f"[清理] 删除无效记录: {drawing_id}")
            continue
        try:
            with open(meta_file, "r", encoding="utf-8") as f:
                data = json.load(f)
            db[drawing_id] = DrawingInfo(**data)
        except Exception as e:
            print(f"[恢复] 跳过 {drawing_id}: {e}")
    if cleaned > 0:
        print(f"[启动] 已清理 {cleaned} 份无效图纸记录")
    return db


def pdf_coord_to_screen(rect: fitz.Rect, page_height: float, scale: float = 1.0) -> BBox:
    """
    PDF 坐标系原点在左下角；屏幕/canvas 原点在左上角。
    转换公式：screen_y = page_height - pdf_y1
    scale 默认1，前端用 scale=1 接收后再乘以自己的渲染缩放。
    """
    x0, y0, x1, y1 = rect.x0, rect.y0, rect.x1, rect.y1
    screen_x = x0 * scale
    screen_y = (page_height - y1) * scale
    w = (x1 - x0) * scale
    h = (y1 - y0) * scale
    return BBox(x=round(screen_x, 2), y=round(screen_y, 2),
                width=round(w, 2), height=round(h, 2))


# 用于识别尺寸标注的正则（含数字+单位）
DIM_PATTERN = re.compile(
    r'^\s*[-+]?\d+(?:\.\d+)?\s*(?:mm|cm|m|km|″|\'|inch|°|%|‰|@)?\s*$'
)

# 常见标题栏关键字
TITLE_KEYS = {
    "工程名称": "project_name",
    "项目名称": "project_name",
    "工程项目": "project_name",
    "图名": "drawing_name",
    "图纸名称": "drawing_name",
    "图号": "drawing_no",
    "图纸编号": "drawing_no",
    "设计": "designer",
    "设计人": "designer",
    "校核": "checker",
    "校核人": "checker",
    "日期": "date",
    "比例": "scale",
    "比例尺": "scale",
}


def classify_block(text: str, font_size: float) -> str:
    """根据文字内容和字号推断类型"""
    text = text.strip()
    if not text:
        return "text"
    if DIM_PATTERN.match(text):
        return "dimension"
    if font_size >= 14:
        return "title"
    # 含中文且字号适中 → 可能是标注
    has_cjk = any('\u4e00' <= c <= '\u9fff' for c in text)
    if has_cjk and font_size >= 8:
        return "annotation"
    return "text"


def extract_meta_from_blocks(blocks: List[Dict]) -> DrawingMeta:
    """
    扫描所有文字块，用关键字上下文匹配提取图纸属性。
    策略：
      1. 优先使用图框识别结果（is_title_block=True）
      2. 找到关键字块后，取同行或紧随其后的块作为值
    """
    meta = DrawingMeta()

    # 分离图框识别块和普通块
    title_blocks = [b for b in blocks if b.get("is_title_block")]
    regular_blocks = [b for b in blocks if not b.get("is_title_block")]

    # 优先从图框块中提取
    blocks_to_search = title_blocks if title_blocks else regular_blocks
    texts = [b["text"].strip() for b in blocks_to_search]

    # 遍历寻找关键字
    for i, t in enumerate(texts):
        for kw, field in TITLE_KEYS.items():
            if kw in t:
                # 先尝试从同一文本块中解析（"图号: XYZ-001"）
                after = re.sub(re.escape(kw), "", t, count=1).strip(" :：")
                if not after and i + 1 < len(texts):
                    after = texts[i + 1].strip()
                if after:
                    if field == "drawing_name" and not meta.drawing_name:
                        meta.drawing_name = after
                    elif field == "drawing_no" and not meta.drawing_no:
                        meta.drawing_no = after
                    elif field == "project_name" and not meta.project_name:
                        meta.project_name = after
                    elif field == "designer" and not meta.designer:
                        meta.designer = after
                    elif field == "checker" and not meta.checker:
                        meta.checker = after
                    elif field == "date" and not meta.date:
                        meta.date = after
                    elif field == "scale" and not meta.scale:
                        meta.scale = after

    # 若仍未找到图名，取字号最大的文字块（从所有块中选）
    if not meta.drawing_name and blocks:
        biggest = max(blocks, key=lambda b: b.get("font_size", 0))
        meta.drawing_name = biggest["text"].strip()

    return meta


def enhance_image_for_ocr(pil_img: Image.Image) -> Image.Image:
    """
    对图像进行预处理以提升 OCR 识别率（主要用于表格线较多的场景）：
    1. 转灰度（减少噪声干扰）
    2. 对比度增强（让文字更清晰）
    3. 轻微锐化（让笔画边缘更清晰，但不过度）
    注意：直接识别时可能不调用此函数，避免过度处理适得其反
    """
    # 转灰度
    gray = pil_img.convert('L')
    # 对比度增强 1.3 倍（比之前温和）
    gray = ImageEnhance.Contrast(gray).enhance(1.3)
    # 轻微锐化（避免过度锐化导致表格线更明显）
    gray = gray.filter(ImageFilter.UnsharpMask(radius=1, percent=120, threshold=2))
    return gray.convert('RGB')


def detect_title_block(page: fitz.Page, page_image: Image.Image) -> tuple:
    """
    检测图框区域（右下角）。
    返回：(x0, y0, x1, y1) PDF 坐标，未检测到返回 None
    """
    # 图框通常在右下角 25% 区域
    W = page.rect.width
    H = page.rect.height
    x0 = W * 0.6  # 右侧 40%
    y0 = H * 0.75  # 底部 25%
    x1 = W
    y1 = H

    # 简单检测：该区域内是否有多行文字
    # 转换为像素坐标
    zoom = 2
    mat = fitz.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=mat, clip=(x0, y0, x1, y1))
    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)

    # 如果图像过小或空白，则不是图框
    if pix.width < 100 or pix.height < 50:
        return None

    return (x0, y0, x1, y1)


def ocr_title_block(reader, page: fitz.Page, config) -> List[Dict]:
    """
    专门识别图框区域（右下角）。
    使用更高分辨率和针对性参数，提升图名、图号、日期识别准确性。
    兼容 EasyOCR 和 PaddleOCR 引擎。
    """
    title_block_rect = detect_title_block(page, None)
    if not title_block_rect:
        return []

    x0, y0, x1, y1 = title_block_rect
    print(f"[图框识别] 检测到图框区域: ({x0:.0f}, {y0:.0f}) → ({x1:.0f}, {y1:.0f})")

    # 图框使用更高分辨率（zoom=6）
    title_zoom = 6
    mat = fitz.Matrix(title_zoom, title_zoom)
    pix = page.get_pixmap(matrix=mat, clip=(x0, y0, x1, y1))
    scale_factor = 1.0 / title_zoom

    # 转换为 numpy 数组
    pil_img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)

    # 图框区域增强：更高对比度 + 锐化
    gray = pil_img.convert('L')
    gray = ImageEnhance.Contrast(gray).enhance(1.5)  # 更强对比度
    gray = gray.filter(ImageFilter.UnsharpMask(radius=1, percent=150, threshold=2))
    img_np = np.array(gray.convert('RGB'))

    # 根据引擎类型选择调用参数
    from backend.ocr.paddleocr_adapter import PaddleOCRAdapter
    if isinstance(reader, PaddleOCRAdapter):
        # PaddleOCR 只支持 confidence_threshold
        results = reader.readtext(
            img_np,
            confidence_threshold=getattr(config, 'confidence_threshold', 0.1),
        )
    else:
        # EasyOCR 专有参数
        results = reader.readtext(
            img_np,
            paragraph=False,  # 图框每行独立
            text_threshold=0.2,  # 更低检测阈值
            low_text=0.05,  # 更宽容
            link_threshold=0.15,  # 避免过度合并
            canvas_size=None,
            width_ths=0.8,  # 允许同行连接
            height_ths=0.8,
            decoder='greedy',
            beamWidth=5,
            batch_size=1,
            workers=1,
            allowlist=None,
            blocklist=None,
            detail=1,
            rotation_info=None,
            paragraph_separator='',
            x_ths=0.8,
            y_ths=0.8,
            min_size=10,
        )

    # 转换为标准格式
    blocks = []
    page_height = page.rect.height

    for bbox, text, conf in results:
        # 坐标从图框偏移还原到整页坐标
        x_coords = [p[0] + x0 * title_zoom for p in bbox]
        y_coords = [p[1] + y0 * title_zoom for p in bbox]
        x_min, x_max = min(x_coords), max(x_coords)
        y_min, y_max = min(y_coords), max(y_coords)

        # 转换到 PDF pt 坐标
        pdf_x = x_min * scale_factor
        pdf_y = y_min * scale_factor
        pdf_width = (x_max - x_min) * scale_factor
        pdf_height = (y_max - y_min) * scale_factor

        # 图框文字通常较小，估计字号
        est_font_size = min(10, pdf_height * 0.7)
        category = classify_block(text, est_font_size)

        blocks.append({
            "id": str(uuid.uuid4()),
            "page": 1,  # 图框通常在第一页
            "text": text,
            "bbox": {
                "x": round(pdf_x, 2),
                "y": round(pdf_y, 2),
                "width": round(pdf_width, 2),
                "height": round(pdf_height, 2),
            },
            "font_size": round(est_font_size, 2),
            "font_name": "ocr-title",
            "category": category,
            "confidence": round(conf, 2),
            "is_title_block": True,  # 标记为图框识别
        })

    print(f"[图框识别] 识别到 {len(blocks)} 个图框文字块")
    return blocks


def ocr_image_region(reader, img_np: np.ndarray, tile_name: str = "整页") -> List[tuple]:
    """
    对单张图片（numpy array）调用 EasyOCR，返回 (bbox, text, conf) 列表。
    注意：当 paragraph=True 时，EasyOCR 返回格式为 [bbox, text]，不含置信度
    """
    config = get_ocr_config()
    engine = config.engine
    engine_config = getattr(config, engine, config.easyocr)

    try:
        if engine == "easyocr":
            result = reader.readtext(
                img_np,
                paragraph=engine_config.paragraph,
                text_threshold=engine_config.text_threshold,
                low_text=engine_config.low_text,
                link_threshold=engine_config.link_threshold,
            )
        else:
            result = reader.readtext(
                img_np,
                confidence_threshold=getattr(engine_config, 'confidence_threshold', 0.1),
            )
    except Exception as e:
        print(f"[OCR ERROR] {engine} reader.readtext 失败: {e}")
        return []

    print(f"[OCR DEBUG] {tile_name} {engine} raw result count: {len(result)}, img shape: {img_np.shape}")
    if result:
        print(f"[OCR DEBUG] 样例: {result[0]}")

    # paragraph=True 时返回 [bbox, text]，没有置信度，设默认值 1.0
    filtered = []
    for item in result:
        if len(item) == 2:
            bbox, text = item
            conf = 1.0  # 段落模式下没有置信度，设为 1.0
        else:
            bbox, text, conf = item

        # 仅在有置信度时才过滤（段落模式下不过滤）
        if len(item) == 3 and conf < getattr(engine_config, 'confidence_threshold', 0.1):
            continue

        if text.strip():  # 过滤空文本
            filtered.append((bbox, text, conf))

    print(f"[OCR DEBUG] {tile_name} 过滤后: {len(filtered)} 条")
    return filtered


def parse_pdf_page_with_ocr(doc: fitz.Document, page_number: int, drawing_id: Optional[str] = None, use_ocr: bool = False, force_reocr: bool = False) -> List[Dict]:
    """
    解析 PDF 页面，优先用文字层，无文字层时自动用 OCR。
    OCR 策略：
      1. zoom=3 渲染整页（高分辨率）
      2. 不做图像预处理（保持原色，避免增强过度）
      3. 整页识别 + 分块识别（3×2 网格，每块有 10% 重叠）
      4. 合并去重（IoU > 0.5 视为重复）
    page_number 从 1 开始。
    drawing_id: 用于 OCR 结果缓存
    force_reocr: 强制重新 OCR，清除缓存
    """
    page = doc[page_number - 1]
    page_height = page.rect.height

    # ── 先尝试文字层提取 ──────────────────────────────────
    blocks_out = []
    raw = page.get_text("dict", flags=fitz.TEXT_PRESERVE_WHITESPACE)

    for block in raw.get("blocks", []):
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                text = span.get("text", "").strip()
                if not text:
                    continue
                rect = fitz.Rect(span["bbox"])
                bbox = pdf_coord_to_screen(rect, page_height)
                font_size = round(span.get("size", 0), 2)
                font_name = span.get("font", "")
                category = classify_block(text, font_size)

                blocks_out.append({
                    "id": str(uuid.uuid4()),
                    "page": page_number,
                    "text": text,
                    "bbox": bbox.model_dump(),
                    "font_size": font_size,
                    "font_name": font_name,
                    "category": category,
                    "confidence": 1.0,  # 文字层置信度为 1.0
                    "is_ocr": False
                })

    # ── 无文字层或强制 OCR 时，启用 OCR ──────────────────
    if not blocks_out or use_ocr:
        # 尝试从缓存加载 OCR 结果
        cached_blocks = None
        if drawing_id and not force_reocr:
            cached_blocks = load_ocr_cache(drawing_id, page_number)
            if cached_blocks:
                # 将缓存的 TextBlock 转换为字典格式
                blocks_out.extend([b.model_dump() for b in cached_blocks])
                print(f"[缓存] 使用缓存结果: {drawing_id} - 页面 {page_number}")
                return blocks_out

        # 如果强制重新 OCR，清除缓存
        if drawing_id and force_reocr:
            clear_ocr_cache(drawing_id, page_number)
            print(f"[缓存] 已清除缓存，重新 OCR: {drawing_id} - 页面 {page_number}")

        print(f"[OCR] 页面 {page_number} 使用 OCR 识别")
        try:
            reader = get_ocr_reader()
            full_config = get_ocr_config()
            engine = full_config.engine
            # 根据当前引擎读取对应配置（不再硬编码 easyocr）
            config = getattr(full_config, engine, full_config.easyocr)

            # 使用配置的 zoom 值
            zoom = getattr(config, 'zoom', 3)
            mat = fitz.Matrix(zoom, zoom)
            pix = page.get_pixmap(matrix=mat)
            scale_factor = 1.0 / zoom

            # 使用 RGB 图像
            pil_img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
            # 根据配置决定是否增强
            enable_enhance = getattr(config, 'enable_enhance', False)
            if enable_enhance:
                img_np_raw = np.array(pil_img)
                img_np_enhanced = np.array(enhance_image_for_ocr(pil_img))
            else:
                img_np_raw = np.array(pil_img)
                img_np_enhanced = np.array(pil_img)

            # ── 整页识别（使用原图）───────────────────────────
            all_ocr_results = ocr_image_region(reader, img_np_raw)

            # ── 分块识别（根据配置，修复：for 循环放在 if 内部）─────────────────────────────
            if getattr(config, 'enable_tiling', False):
                cols, rows = config.tile_cols, config.tile_rows
                overlap = config.tile_overlap
                W, H = pix.width, pix.height
                tile_w = int(W / cols * (1 + overlap))
                tile_h = int(H / rows * (1 + overlap))

                for row in range(rows):
                    for col in range(cols):
                        # 计算裁剪区域（带重叠）
                        x0 = max(0, int(col * W / cols - W * overlap / 2))
                        y0 = max(0, int(row * H / rows - H * overlap / 2))
                        x1 = min(W, x0 + tile_w)
                        y1 = min(H, y0 + tile_h)

                        # 分块使用增强图像（处理表格线干扰）
                        tile = img_np_enhanced[y0:y1, x0:x1]
                        tile_results = ocr_image_region(reader, tile)

                        # 坐标从 tile 偏移还原到整页坐标
                        for bbox, text, conf in tile_results:
                            shifted_bbox = [
                                [p[0] + x0, p[1] + y0] for p in bbox
                            ]
                            all_ocr_results.append((shifted_bbox, text, conf))

            # ── 去重（同位置同文字视为重复）─────────────
            def bbox_center(bbox):
                xs = [p[0] for p in bbox]
                ys = [p[1] for p in bbox]
                return (sum(xs)/4, sum(ys)/4)

            def bbox_area(bbox):
                xs = [p[0] for p in bbox]
                ys = [p[1] for p in bbox]
                return (max(xs)-min(xs)) * (max(ys)-min(ys))

            def iou(b1, b2):
                """简化版 IoU（轴对齐矩形）"""
                xs1 = [p[0] for p in b1]; ys1 = [p[1] for p in b1]
                xs2 = [p[0] for p in b2]; ys2 = [p[1] for p in b2]
                ix0 = max(min(xs1), min(xs2)); ix1 = min(max(xs1), max(xs2))
                iy0 = max(min(ys1), min(ys2)); iy1 = min(max(ys1), max(ys2))
                if ix1 <= ix0 or iy1 <= iy0:
                    return 0.0
                inter = (ix1-ix0) * (iy1-iy0)
                union = bbox_area(b1) + bbox_area(b2) - inter
                return inter / union if union > 0 else 0.0

            # 按置信度排序，保留高置信度结果，去掉重叠
            all_ocr_results.sort(key=lambda x: -x[2])
            kept = []
            for item in all_ocr_results:
                bbox, text, conf = item
                # 检查是否与已保留的框重叠
                is_dup = any(iou(bbox, k[0]) > 0.5 for k in kept)
                if not is_dup:
                    kept.append(item)

            print(f"[OCR] 页面 {page_number}: 原始 {len(all_ocr_results)} 块 → 去重后 {len(kept)} 块")

            # ── 转换坐标并输出 ───────────────────────────
            ocr_blocks = []
            for bbox, text, conf in kept:
                x_coords = [p[0] for p in bbox]
                y_coords = [p[1] for p in bbox]
                x_min, x_max = min(x_coords), max(x_coords)
                y_min, y_max = min(y_coords), max(y_coords)

                # EasyOCR 是屏幕坐标系（y 向下），除以 zoom 还原到 PDF pt
                pdf_x = x_min * scale_factor
                pdf_y = y_min * scale_factor
                pdf_width = (x_max - x_min) * scale_factor
                pdf_height = (y_max - y_min) * scale_factor

                est_font_size = min(12, pdf_height * 0.6)
                category = classify_block(text, est_font_size)

                block_dict = {
                    "id": str(uuid.uuid4()),
                    "page": page_number,
                    "text": text,
                    "bbox": {
                        "x": round(pdf_x, 2),
                        "y": round(pdf_y, 2),
                        "width": round(pdf_width, 2),
                        "height": round(pdf_height, 2),
                    },
                    "font_size": round(est_font_size, 2),
                    "font_name": "ocr",
                    "category": category,
                    "confidence": round(conf, 2),
                    "is_ocr": True
                }
                ocr_blocks.append(block_dict)

            # 保存 OCR 结果到缓存
            if drawing_id and ocr_blocks:
                save_ocr_cache(drawing_id, page_number, [TextBlock(**b) for b in ocr_blocks])

            # 将 OCR 结果添加到输出
            blocks_out.extend(ocr_blocks)

        except Exception as e:
            import traceback
            print(f"[OCR] 页面 {page_number} 识别失败: {e}")
            traceback.print_exc()

    # ── 图框专用识别（第一页且启用 OCR 时）─────────────────────
    if page_number == 1 and use_ocr:
        try:
            reader = get_ocr_reader()
            full_config = get_ocr_config()
            engine = full_config.engine
            config = getattr(full_config, engine, full_config.easyocr)
            title_blocks = ocr_title_block(reader, page, config)

            # 合并图框识别结果（去重）
            for tb in title_blocks:
                # 检查是否与已有块重叠
                tb_rect = fitz.Rect(tb["bbox"]["x"], tb["bbox"]["y"],
                                   tb["bbox"]["x"] + tb["bbox"]["width"],
                                   tb["bbox"]["y"] + tb["bbox"]["height"])
                is_dup = False
                for existing in blocks_out:
                    ex_rect = fitz.Rect(existing["bbox"]["x"], existing["bbox"]["y"],
                                      existing["bbox"]["x"] + existing["bbox"]["width"],
                                      existing["bbox"]["y"] + existing["bbox"]["height"])
                    if tb_rect.intersects(ex_rect):
                        # 如果图框识别置信度更高，替换现有块
                        if tb["confidence"] > existing.get("confidence", 0):
                            blocks_out.remove(existing)
                        else:
                            is_dup = True
                            break

                if not is_dup:
                    blocks_out.append(tb)

        except Exception as e:
            import traceback
            print(f"[图框识别] 第一页图框识别失败: {e}")
            traceback.print_exc()

    return blocks_out


def parse_pdf_page(doc: fitz.Document, page_number: int) -> List[Dict]:
    """兼容旧接口的包装函数"""
    return parse_pdf_page_with_ocr(doc, page_number, use_ocr=False)


# ── API 端点 ──────────────────────────────────────────────

@app.get("/")
async def root():
    return {"message": "PDFCAD-Get API v2", "status": "running"}


# ---------- 上传 ----------

@app.post("/api/drawings/upload")
async def upload_drawing(file: UploadFile = File(...), use_ocr: bool = False):
    """
    上传 PDF 图纸。
    - use_ocr=True: 强制使用 OCR（适用于扫描件）
    - use_ocr=False: 优先文字层，无文字层时自动用 OCR
    返回图纸 ID 和基本信息（包含提取的元数据）。
    """
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="只支持 PDF 文件")

    drawing_id = str(uuid.uuid4())
    save_path = UPLOAD_DIR / f"{drawing_id}.pdf"

    # 保存文件
    content = await file.read()
    with open(save_path, "wb") as f:
        f.write(content)

    file_size = len(content)

    # 用 PyMuPDF 解析基本信息
    try:
        doc = fitz.open(str(save_path))
        total_pages = doc.page_count

        # 提取全部文字块（前3页用于标题栏识别，足够）
        all_blocks: List[Dict] = []
        ocr_mode = use_ocr
        for p in range(1, min(total_pages + 1, 4)):
            blocks = parse_pdf_page_with_ocr(doc, p, use_ocr=ocr_mode)
            all_blocks.extend(blocks)

        meta = extract_meta_from_blocks(all_blocks)

        # 若文件名含有图号信息也提取一下
        stem = Path(file.filename).stem
        if not meta.drawing_name:
            meta.drawing_name = stem
        if not meta.drawing_no:
            # 尝试从文件名提取图号（如 "GS-001 总平面图"）
            m = re.match(r'^([A-Z]{1,4}-?\d{3,})', stem)
            if m:
                meta.drawing_no = m.group(1)

        doc.close()
    except Exception as e:
        save_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"PDF 解析失败: {e}")

    import datetime
    drawing_info = DrawingInfo(
        id=drawing_id,
        filename=file.filename,
        total_pages=total_pages,
        file_size=file_size,
        meta=meta,
        upload_time=datetime.datetime.now().isoformat(timespec="seconds"),
    )
    DRAWINGS_DB[drawing_id] = drawing_info
    save_drawing_meta(drawing_info)   # 持久化到磁盘

    mode_str = "OCR" if use_ocr else "文字层+OCR"
    print(f"[上传] {file.filename} → id={drawing_id}, pages={total_pages}, mode={mode_str}")
    return drawing_info


# ---------- 图纸列表 ----------

@app.get("/api/drawings", response_model=List[DrawingInfo])
async def list_drawings():
    """获取已上传的所有图纸"""
    return list(DRAWINGS_DB.values())


@app.get("/api/drawings/{drawing_id}", response_model=DrawingInfo)
async def get_drawing(drawing_id: str):
    if drawing_id not in DRAWINGS_DB:
        raise HTTPException(status_code=404, detail="图纸不存在")
    return DRAWINGS_DB[drawing_id]


@app.delete("/api/drawings/{drawing_id}")
async def delete_drawing(drawing_id: str):
    if drawing_id not in DRAWINGS_DB:
        raise HTTPException(status_code=404, detail="图纸不存在")
    pdf_path = UPLOAD_DIR / f"{drawing_id}.pdf"
    pdf_path.unlink(missing_ok=True)
    meta_path = META_DIR / f"{drawing_id}.json"
    meta_path.unlink(missing_ok=True)
    del DRAWINGS_DB[drawing_id]
    return {"message": "已删除"}


# ---------- OCR 配置 ----------

@app.get("/api/settings/ocr", response_model=OcrConfig)
async def get_ocr_settings():
    """获取当前 OCR 配置"""
    return get_ocr_config()


@app.post("/api/settings/ocr")
async def update_ocr_settings(config: OcrConfig):
    """更新 OCR 配置"""
    update_ocr_config(config)
    return {"message": "OCR 配置已更新", "config": config.model_dump()}


# ---------- PDF 文件流 ----------

@app.get("/api/drawings/{drawing_id}/pdf")
async def get_pdf(drawing_id: str):
    """返回原始 PDF 文件流，供前端 PDF.js 渲染"""
    if drawing_id not in DRAWINGS_DB:
        raise HTTPException(status_code=404, detail="图纸不存在")
    pdf_path = UPLOAD_DIR / f"{drawing_id}.pdf"
    if not pdf_path.exists():
        raise HTTPException(status_code=404, detail="PDF 文件不存在")
    filename = DRAWINGS_DB[drawing_id].filename
    # RFC 5987：对非ASCII文件名用UTF-8编码
    encoded_name = quote(filename, safe="")
    return FileResponse(
        str(pdf_path),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"inline; filename*=UTF-8''{encoded_name}",
            "Cache-Control": "no-cache",
        },
    )


# ---------- 页面文字块（真实提取） ----------

@app.get("/api/drawings/{drawing_id}/pages/{page_number}/blocks",
         response_model=List[TextBlock])
async def get_page_blocks(drawing_id: str, page_number: int, use_ocr: bool = False, reocr: bool = False):
    """
    提取指定页面的所有文字块（真实坐标）。
    - use_ocr: 强制使用 OCR
    - reocr: 强制重新 OCR（清除缓存）
    坐标已转换为屏幕坐标系（左上角原点），单位为 PDF 点（pt）。
    前端按实际渲染 scale 乘以这些值即可定位。
    """
    if drawing_id not in DRAWINGS_DB:
        raise HTTPException(status_code=404, detail="图纸不存在")
    info = DRAWINGS_DB[drawing_id]
    if page_number < 1 or page_number > info.total_pages:
        raise HTTPException(status_code=400, detail="页码超出范围")

    pdf_path = UPLOAD_DIR / f"{drawing_id}.pdf"
    try:
        doc = fitz.open(str(pdf_path))
        raw_blocks = parse_pdf_page_with_ocr(doc, page_number, drawing_id=drawing_id, use_ocr=use_ocr, force_reocr=reocr)
        doc.close()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"解析失败: {e}")

    return [TextBlock(**b) for b in raw_blocks]


# ---------- 页面尺寸 ----------

@app.get("/api/drawings/{drawing_id}/pages/{page_number}/size")
async def get_page_size(drawing_id: str, page_number: int):
    """返回页面的原始尺寸（pt），前端据此计算 scale"""
    if drawing_id not in DRAWINGS_DB:
        raise HTTPException(status_code=404, detail="图纸不存在")
    pdf_path = UPLOAD_DIR / f"{drawing_id}.pdf"
    doc = fitz.open(str(pdf_path))
    page = doc[page_number - 1]
    w, h = page.rect.width, page.rect.height
    doc.close()
    return {"width": w, "height": h, "page": page_number}


# ---------- 全部实体汇总 ----------

@app.get("/api/drawings/{drawing_id}/entities")
async def get_all_entities(drawing_id: str, use_ocr: bool = False, reocr: bool = False):
    """
    提取图纸所有页面的全部文字实体，并按类别分组返回。
    用于右侧实体汇总面板。
    - use_ocr: 强制使用 OCR（适用于扫描件）
    - reocr: 强制重新 OCR（清除缓存）
    """
    if drawing_id not in DRAWINGS_DB:
        raise HTTPException(status_code=404, detail="图纸不存在")
    info = DRAWINGS_DB[drawing_id]
    pdf_path = UPLOAD_DIR / f"{drawing_id}.pdf"

    try:
        doc = fitz.open(str(pdf_path))
        all_blocks: List[Dict] = []
        for p in range(1, info.total_pages + 1):
            all_blocks.extend(parse_pdf_page_with_ocr(doc, p, drawing_id=drawing_id, use_ocr=use_ocr, force_reocr=reocr))
        doc.close()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"解析失败: {e}")

    # 按类别分组
    grouped: Dict[str, List] = {}
    for b in all_blocks:
        cat = b["category"]
        grouped.setdefault(cat, [])
        grouped[cat].append(b)

    return {
        "drawing_id": drawing_id,
        "total": len(all_blocks),
        "by_category": grouped,
        "meta": info.meta.model_dump(),
    }


# ---------- OCR 缓存管理 ----------

@app.delete("/api/drawings/{drawing_id}/ocr-cache")
async def clear_drawing_ocr_cache(drawing_id: str, page_number: Optional[int] = None):
    """
    清除指定图纸的 OCR 缓存。
    - page_number: 可选，清除指定页面的缓存。不提供则清除整份图纸的所有缓存。
    """
    if drawing_id not in DRAWINGS_DB:
        raise HTTPException(status_code=404, detail="图纸不存在")

    clear_ocr_cache(drawing_id, page_number)

    if page_number:
        message = f"已清除图纸 {drawing_id} 页面 {page_number} 的 OCR 缓存"
    else:
        message = f"已清除图纸 {drawing_id} 的所有 OCR 缓存"

    return {
        "success": True,
        "message": message,
        "drawing_id": drawing_id,
        "page_number": page_number,
    }


# ---------- 启动 ----------

@app.on_event("startup")
async def startup_event():
    global DRAWINGS_DB
    # 加载 OCR 配置
    load_ocr_config()
    # 从磁盘恢复数据（后端重启后图纸数据不丢失）
    DRAWINGS_DB = load_all_drawings()
    print("\n" + "=" * 60)
    print("PDFCAD-Get API v2 启动")
    print(f"上传目录: {UPLOAD_DIR}")
    print(f"已恢复图纸: {len(DRAWINGS_DB)} 份")
    print(f"OCR 配置: engine={get_ocr_config().engine}")
    print("API 文档: http://localhost:8080/docs")
    print("=" * 60 + "\n")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8080,
        reload=False,
        timeout_keep_alive=600,  # 增加到 600s，适应 OCR 长时间处理
    )
