"""
报告生成 API 接口
"""
import logging
from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel

from core.report_generator import ReportGenerator, ReportData, ConflictData

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/report", tags=["report"])


class ConflictDataModel(BaseModel):
    rule_id: str = ""
    description: str = ""
    severity: str = "MINOR"
    status: str = "OPEN"
    expected_value: str = ""
    actual_value: str = ""
    comment: str = ""


class ReportRequest(BaseModel):
    project_id: int
    project_name: str = "未命名项目"
    format: str = "html"   # html / pdf
    conflicts: list[ConflictDataModel] = []
    quantities: list[dict] = []


@router.post("/generate")
async def generate_report(request: ReportRequest):
    """生成冲突检测报告"""
    data = ReportData(
        project_name=request.project_name,
        project_id=request.project_id,
        conflicts=[
            ConflictData(
                rule_id=c.rule_id,
                description=c.description,
                severity=c.severity,
                status=c.status,
                expected_value=c.expected_value,
                actual_value=c.actual_value,
                comment=c.comment,
            )
            for c in request.conflicts
        ],
        quantities=request.quantities,
    )

    generator = ReportGenerator()
    content = generator.generate(data, format=request.format)

    if request.format == "pdf":
        return Response(
            content=content,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=report_{request.project_id}.pdf"},
        )
    else:
        return Response(
            content=content,
            media_type="text/html; charset=utf-8",
        )
