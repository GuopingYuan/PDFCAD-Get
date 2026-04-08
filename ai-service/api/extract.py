"""
实体提取接口
"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
from core.entity_extractor.extractor import EntityExtractor

router = APIRouter()

extractor = EntityExtractor()


class ExtractRequest(BaseModel):
    text: str
    page_id: Optional[int] = None
    project_id: Optional[int] = None


@router.post("/entities")
async def extract_entities(request: ExtractRequest):
    """从文本中提取桥梁实体"""
    entities = extractor.extract(request.text)
    return {"entities": entities}
