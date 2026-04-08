"""
冲突检测接口
"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import Any
from core.rule_engine.engine import RuleEngine

router = APIRouter()
engine = RuleEngine()


class CheckRequest(BaseModel):
    project_id: int
    entities: list[dict[str, Any]]


@router.post("/check")
async def check_conflicts(request: CheckRequest):
    """运行冲突检测规则"""
    conflicts = engine.run(request.project_id, request.entities)
    return {"conflicts": conflicts}
