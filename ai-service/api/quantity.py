"""
工程量计算与导出 API
"""
import io
import logging
from fastapi import APIRouter
from fastapi.responses import Response, JSONResponse
from pydantic import BaseModel

from core.quantity_calculator import QuantityCalculator
from core.entity_extractor.extractor import EntityExtractor

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/quantity", tags=["quantity"])


class EntityInput(BaseModel):
    id: int = 0
    entity_type: str
    entity_name: str = ""
    value: str
    unit: str = ""
    confidence: float = 0.8


class QuantityCalcRequest(BaseModel):
    project_id: int
    entities: list[EntityInput]


class QuantityExportRequest(BaseModel):
    project_id: int
    project_name: str = "未命名项目"
    quantities: list[dict]
    export_time: str = ""


@router.post("/calculate")
async def calculate_quantities(request: QuantityCalcRequest):
    """计算工程量"""
    entities = [
        {
            "entity_type": e.entity_type,
            "entity_name": e.entity_name,
            "value": e.value,
            "unit": e.unit,
            "confidence": e.confidence,
        }
        for e in request.entities
    ]

    calculator = QuantityCalculator()
    results = calculator.calculate_all(request.project_id, entities)

    return JSONResponse({"quantities": results, "total": len(results)})


@router.post("/export")
async def export_quantities(request: QuantityExportRequest):
    """导出工程量 Excel"""
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
        from openpyxl.utils import get_column_letter

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "工程量清单"

        # 标题行
        title_font = Font(name="微软雅黑", size=14, bold=True)
        ws.merge_cells("A1:G1")
        ws["A1"] = f"公路桥梁工程量清单 - {request.project_name}"
        ws["A1"].font = title_font
        ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[1].height = 30

        # 时间行
        ws.merge_cells("A2:G2")
        ws["A2"] = f"生成时间：{request.export_time}"
        ws["A2"].alignment = Alignment(horizontal="center")

        # 表头
        headers = ["构件类型", "构件名称", "工程量", "单位", "计算公式", "置信度", "是否手动修正"]
        header_fill = PatternFill("solid", fgColor="4472C4")
        header_font = Font(name="微软雅黑", size=10, bold=True, color="FFFFFF")
        thin_border = Border(
            left=Side(style="thin"), right=Side(style="thin"),
            top=Side(style="thin"), bottom=Side(style="thin")
        )
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=3, column=col, value=header)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")
            cell.border = thin_border

        # 设置列宽
        col_widths = [15, 20, 12, 8, 40, 10, 12]
        for i, width in enumerate(col_widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = width

        # 数据行
        # 按构件类型分组
        component_type_map = {
            "pile_foundation": "桩基础",
            "pile_cap": "承台",
            "pier_column": "墩柱",
            "cap_beam": "盖梁",
            "precast_beam": "预制梁",
            "abutment": "桥台",
        }
        row_num = 4
        for item in request.quantities:
            comp_type = component_type_map.get(item.get("component_type", ""), item.get("component_type", ""))
            for col, value in enumerate([
                comp_type,
                item.get("component_name", ""),
                item.get("quantity", 0),
                item.get("unit", "m³"),
                item.get("formula", ""),
                f"{item.get('confidence', 0):.1%}",
                "是" if item.get("manual_override") else "否",
            ], 1):
                cell = ws.cell(row=row_num, column=col, value=value)
                cell.border = thin_border
                cell.alignment = Alignment(horizontal="center" if col in [1, 3, 4, 6, 7] else "left")
                if row_num % 2 == 0:
                    cell.fill = PatternFill("solid", fgColor="EEF2FF")
            row_num += 1

        # 保存到内存
        buffer = io.BytesIO()
        wb.save(buffer)
        excel_bytes = buffer.getvalue()

        return Response(
            content=excel_bytes,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": f"attachment; filename=quantities_{request.project_id}.xlsx"
            },
        )
    except ImportError:
        return JSONResponse({"error": "openpyxl not installed"}, status_code=500)
    except Exception as e:
        logger.error(f"Excel export failed: {e}")
        return JSONResponse({"error": str(e)}, status_code=500)
