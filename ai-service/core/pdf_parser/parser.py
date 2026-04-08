"""
PDF 解析引擎（核心模块，可被其他项目复用）

支持：
- 矢量 PDF：PyMuPDF 直接提取文字、图形、坐标
- 扫描 PDF：渲染为图像后送 OCR 处理
- 混合 PDF：自动判断每页类型
"""
import fitz  # PyMuPDF
from pathlib import Path
from typing import Optional
from dataclasses import dataclass, field
from loguru import logger
from PIL import Image
import io


@dataclass
class TextBlock:
    """文字块"""
    text: str
    x: float
    y: float
    w: float
    h: float
    font_size: float = 0
    is_bold: bool = False


@dataclass
class PageParseResult:
    """单页解析结果"""
    page_number: int
    pdf_type: str  # vector / scanned
    text_blocks: list[TextBlock] = field(default_factory=list)
    raw_text: str = ""
    image: Optional[Image.Image] = None  # 扫描页的渲染图像
    tables: list[list[list[str]]] = field(default_factory=list)
    width: float = 0
    height: float = 0


@dataclass
class PdfParseResult:
    """PDF 文件解析结果"""
    filename: str
    pdf_type: str  # vector / scanned / mixed
    page_count: int
    pages: list[PageParseResult] = field(default_factory=list)
    title_block: dict = field(default_factory=dict)


class PdfParser:
    """
    PDF 解析引擎
    
    自动判断 PDF 类型（矢量/扫描/混合），分别走不同的解析通道。
    核心模块，设计为可独立使用，不依赖 Web 框架。
    """

    def __init__(self, dpi: int = 300):
        self.dpi = dpi

    def parse(self, file_path: str | Path) -> PdfParseResult:
        """
        解析 PDF 文件
        
        Args:
            file_path: PDF 文件路径
            
        Returns:
            PdfParseResult 包含所有页面的解析结果
        """
        file_path = Path(file_path)
        if not file_path.exists():
            raise FileNotFoundError(f"PDF 文件不存在: {file_path}")

        doc = fitz.open(str(file_path))
        page_count = len(doc)
        logger.info(f"开始解析 PDF: {file_path.name}，共 {page_count} 页")

        pages = []
        type_counts = {"vector": 0, "scanned": 0}

        for page_num in range(page_count):
            page = doc[page_num]
            result = self._parse_page(page, page_num + 1)
            pages.append(result)
            type_counts[result.pdf_type] += 1

        doc.close()

        # 判断整体类型
        if type_counts["scanned"] == 0:
            pdf_type = "vector"
        elif type_counts["vector"] == 0:
            pdf_type = "scanned"
        else:
            pdf_type = "mixed"

        result = PdfParseResult(
            filename=file_path.name,
            pdf_type=pdf_type,
            page_count=page_count,
            pages=pages,
        )

        # 提取图签信息（从最后一页通常是图签页）
        result.title_block = self._extract_title_block(pages)

        logger.info(f"解析完成: {file_path.name}，类型={pdf_type}，"
                    f"矢量={type_counts['vector']}页，扫描={type_counts['scanned']}页")
        return result

    def _parse_page(self, page: fitz.Page, page_number: int) -> PageParseResult:
        """解析单页"""
        width = page.rect.width
        height = page.rect.height

        # 判断页面类型
        text = page.get_text()
        text_ratio = len(text.strip()) / (width * height / 1000)  # 文字密度

        if text_ratio < 0.1:  # 文字极少，判断为扫描页
            return self._parse_scanned_page(page, page_number, width, height)
        else:
            return self._parse_vector_page(page, page_number, text, width, height)

    def _parse_vector_page(
        self, page: fitz.Page, page_number: int, text: str, width: float, height: float
    ) -> PageParseResult:
        """解析矢量 PDF 页面"""
        # 提取文字块（含坐标）
        blocks = page.get_text("dict")["blocks"]
        text_blocks = []

        for block in blocks:
            if block.get("type") == 0:  # 文字块
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        t = span.get("text", "").strip()
                        if not t:
                            continue
                        bbox = span.get("bbox", [0, 0, 0, 0])
                        text_blocks.append(TextBlock(
                            text=t,
                            x=bbox[0],
                            y=bbox[1],
                            w=bbox[2] - bbox[0],
                            h=bbox[3] - bbox[1],
                            font_size=span.get("size", 0),
                            is_bold="bold" in span.get("font", "").lower(),
                        ))

        # 提取表格（基于矢量线条）
        tables = self._extract_tables_from_vector(page)

        return PageParseResult(
            page_number=page_number,
            pdf_type="vector",
            text_blocks=text_blocks,
            raw_text=text,
            tables=tables,
            width=width,
            height=height,
        )

    def _parse_scanned_page(
        self, page: fitz.Page, page_number: int, width: float, height: float
    ) -> PageParseResult:
        """解析扫描 PDF 页面，渲染为高分辨率图像"""
        # 渲染为图像
        mat = fitz.Matrix(self.dpi / 72, self.dpi / 72)
        pix = page.get_pixmap(matrix=mat, colorspace=fitz.csGRAY)
        img_data = pix.tobytes("png")
        image = Image.open(io.BytesIO(img_data))

        return PageParseResult(
            page_number=page_number,
            pdf_type="scanned",
            image=image,
            width=width,
            height=height,
        )

    def _extract_tables_from_vector(self, page: fitz.Page) -> list[list[list[str]]]:
        """从矢量 PDF 中提取表格（基于线条边框）"""
        try:
            tables = page.find_tables()
            result = []
            for table in tables:
                data = table.extract()
                if data:
                    result.append(data)
            return result
        except Exception as e:
            logger.debug(f"表格提取失败: {e}")
            return []

    def _extract_title_block(self, pages: list[PageParseResult]) -> dict:
        """
        提取图签信息（一般在图纸右下角/下方）
        增强版本：支持多种提取方式和备选方案
        """
        import re

        title_block = {}
        
        # 图签关键字模式 - 增加更多变体
        patterns = {
            "drawingNumber": [
                r"图号[：:=＝]?\s*([A-Za-z0-9\-]+)",
                r"编号[：:=＝]?\s*([A-Za-z0-9\-]+)",
                r"号[：:=＝]?\s*([A-Za-z0-9\-]+)",
                r"No\.?\s*[：:=＝]?\s*([A-Za-z0-9\-]+)",
                r"D[G-]?(\d+-\d+)",  # 图号可能是 D-37、G-38 这样的格式
            ],
            "drawingName": [
                r"图名[：:=＝]?\s*(.{2,50})",
                r"名称[：:=＝]?\s*(.{2,50})",
                r"标题[：:=＝]?\s*(.{2,50})",
                r"TITLE[：:=＝]?\s*(.{2,50})",
            ],
            "scale": [
                r"比例[：:=＝]?\s*(1:\d+)",
                r"SCALE[：:=＝]?\s*(1:\d+)",
                r"1:(\d+)",
            ],
            "date": [
                r"日期[：:=＝]?\s*(\d{4}[年\-]\d{1,2}[月\-]?\d{0,2})",
                r"DATE[：:=＝]?\s*(\d{4}-\d{2}-\d{2})",
                r"(\d{4}\.\d{1,2}\.\d{1,2})",
            ],
            "designUnit": [
                r"设计单位[：:=＝]?\s*(.{2,30})",
                r"单位[：:=＝]?\s*(.{2,30}(?:院|所|集团)?.{0,10})",
                r"设计[：:=＝]?\s*(.{2,30})",
            ],
        }

        # 检查前5页和最后5页
        check_pages = pages[:5] + pages[-5:] if len(pages) > 10 else pages

        for page in check_pages:
            if not page.raw_text:
                continue
            text = page.raw_text
            for field, pats in patterns.items():
                if field not in title_block:
                    for pat in pats:
                        m = re.search(pat, text)
                        if m:
                            title_block[field] = m.group(1).strip()
                            break

        return title_block

    def render_page_to_image(
        self, file_path: str | Path, page_number: int, dpi: int = 150
    ) -> Image.Image:
        """渲染指定页为图像（用于缩略图生成）"""
        doc = fitz.open(str(file_path))
        page = doc[page_number - 1]
        mat = fitz.Matrix(dpi / 72, dpi / 72)
        pix = page.get_pixmap(matrix=mat)
        img = Image.open(io.BytesIO(pix.tobytes("png")))
        doc.close()
        return img
