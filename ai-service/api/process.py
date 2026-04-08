"""
PDF 处理接口
"""
from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List
import uuid
from loguru import logger

from core.pdf_parser.parser import PdfParser
from core.ocr.engine import OcrEngine
from core.entity_extractor.extractor import EntityExtractor

router = APIRouter()


class DrawingInfo(BaseModel):
    id: int
    file_path: str
    file_name: str = ""


class ProcessRequest(BaseModel):
    drawing_set_id: int
    drawings: List[DrawingInfo]          # 新：含文件路径
    drawing_ids: Optional[List[int]] = None  # 旧格式兼容（忽略）
    callback_url: Optional[str] = None
    task_id: Optional[str] = None        # 后端传来的 taskId（若有则复用）


class ProcessResponse(BaseModel):
    task_id: str
    status: str = "started"
    message: str = ""


@router.post("/start", response_model=ProcessResponse)
async def start_process(request: ProcessRequest, background_tasks: BackgroundTasks):
    """启动图纸处理任务"""
    task_id = request.task_id or str(uuid.uuid4())
    background_tasks.add_task(
        run_process_task,
        task_id=task_id,
        drawing_set_id=request.drawing_set_id,
        drawings=request.drawings,
        callback_url=request.callback_url,
    )
    return ProcessResponse(task_id=task_id)


async def run_process_task(
    task_id: str,
    drawing_set_id: int,
    drawings: List[DrawingInfo],
    callback_url: Optional[str],
):
    """
    后台处理任务
    
    逐图纸：
    1. PdfParser 解析 PDF（矢量/扫描自动判断）
    2. 扫描页送 OcrEngine
    3. EntityExtractor 提取桥梁工程实体
    4. 每处理完一张图纸发进度回调
    5. 全部完成后发最终回调（含 drawings 信息 + entities）
    """
    import httpx

    parser = PdfParser()
    ocr_engine = OcrEngine()
    extractor = EntityExtractor()

    total = len(drawings)
    processed = 0

    # 收集所有结果
    all_drawing_results = []   # 每张图纸的解析摘要
    all_pages = []             # 每页的解析结果
    all_entities = []          # 全部提取到的桥梁实体

    for drawing in drawings:
        drawing_id = drawing.id
        file_path = drawing.file_path
        file_name = drawing.file_name

        try:
            logger.info(f"[Task {task_id}] Processing drawing {drawing_id}: {file_name}")

            # ---------- 1. 解析 PDF ----------
            parse_result = parser.parse(file_path)

            # ---------- 2. OCR + 实体提取（逐页） ----------
            page_summaries = []
            drawing_entities = []

            for page in parse_result.pages:
                page_text = page.raw_text

                # 扫描页需要先 OCR
                if page.pdf_type == "scanned" and page.image is not None:
                    ocr_result = ocr_engine.recognize(page.image, page.page_number)
                    page_text = ocr_result.raw_text
                    page_confidence = ocr_result.avg_confidence
                    # 将 OCR 结果回写到 page，便于后续图签提取能使用 OCR 文本
                    page.raw_text = page_text
                else:
                    page_confidence = 0.9  # 矢量 PDF 置信度较高

                # ---------- 3. 实体提取 ----------
                entities = extractor.extract(page_text, page_number=page.page_number)

                # 汇总页面信息
                page_summaries.append({
                    "drawing_id": drawing_id,
                    "page_number": page.page_number,
                    "raw_text": page_text[:2000],  # 截断，避免回调体过大
                    "confidence": page_confidence,
                    "extracted_data": {
                        "entity_count": len(entities),
                    },
                })

                # 收集实体，带上页面来源
                for entity in entities:
                    drawing_entities.append({
                        "entity_type": entity.entity_type,
                        "entity_name": entity.entity_name,
                        "value": str(entity.value),
                        "unit": entity.unit,
                        "raw_text": entity.raw_text,
                        "confidence": entity.confidence,
                        "source_page_number": page.page_number,
                        # source_page_id 由后端自己查，AI 不知道 DrawingPage 的数据库 ID
                    })


            # 所有页 OCR 完成后，重新提取图签（此时 OCR 结果已回写到 page.raw_text）
            parse_result.title_block = parser._extract_title_block(parse_result.pages)
            
            # 增强：如果没有提取到图号，尝试从文件名中提取
            if "drawingNumber" not in parse_result.title_block:
                import re
                # 尝试从文件名中提取图号 (例如: "5-3", "5-4", 或 "37-37" 这样的模式)
                match = re.search(r"(\d+[-_]?\d+)(?:[)(）]|\.pdf)", file_name)
                if match:
                    parse_result.title_block["drawingNumber"] = match.group(1).replace("_", "-")
                    logger.debug(f"[Task {task_id}] Drawing {drawing_id}: 从文件名提取图号 {parse_result.title_block['drawingNumber']}")

            # 图纸汇总
            drawing_result = {
                "id": drawing_id,
                "page_count": parse_result.page_count,
                "pdf_type": parse_result.pdf_type,
                "title_block": parse_result.title_block,
                # category 从 title_block 中推断，或留给后端处理
            }
            all_drawing_results.append(drawing_result)
            all_pages.extend(page_summaries)
            all_entities.extend(drawing_entities)

            processed += 1
            progress = int(processed / total * 100)

            logger.info(
                f"[Task {task_id}] Drawing {drawing_id} done: "
                f"pages={parse_result.page_count}, entities={len(drawing_entities)}"
            )

            # ---------- 进度回调 ----------
            if callback_url:
                async with httpx.AsyncClient(timeout=30) as client:
                    await client.post(callback_url, json={
                        "task_id": task_id,
                        "drawing_set_id": drawing_set_id,
                        "progress": progress,
                        "status": "running",
                        # 进度回调只更新单张图纸，避免 payload 过大
                        "drawings": [drawing_result],
                    })

        except FileNotFoundError:
            logger.error(f"[Task {task_id}] File not found: {file_path}")
            # 记录失败信息，继续处理其他图纸
            all_drawing_results.append({
                "id": drawing_id,
                "page_count": 0,
                "pdf_type": "UNKNOWN",
                "title_block": {},
                "error": f"文件不存在: {file_path}",
            })
            processed += 1

        except Exception as e:
            logger.error(f"[Task {task_id}] Error processing drawing {drawing_id}: {e}")
            all_drawing_results.append({
                "id": drawing_id,
                "page_count": 0,
                "pdf_type": "UNKNOWN",
                "title_block": {},
                "error": str(e),
            })
            processed += 1

    # ---------- 完成回调（携带全量结果） ----------
    if callback_url:
        async with httpx.AsyncClient(timeout=60) as client:
            await client.post(callback_url, json={
                "task_id": task_id,
                "drawing_set_id": drawing_set_id,
                "progress": 100,
                "status": "completed",
                "drawings": all_drawing_results,  # 各图纸的 pageCount/titleBlock/pdfType
                "pages": all_pages,               # 各页面文本和置信度
                "entities": all_entities,         # 提取到的桥梁实体
            })

    logger.info(
        f"[Task {task_id}] All done: {total} drawings, "
        f"{len(all_pages)} pages, {len(all_entities)} entities"
    )
