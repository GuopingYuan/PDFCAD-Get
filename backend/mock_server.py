"""
Mock Backend Service - 临时后端，用于前端测试
生产环境应使用真实的 Spring Boot 后端
"""
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel
from typing import Optional, List
import json
import uuid
import math
import re
from pathlib import Path
import shutil

app = FastAPI(
    title="PDFCAD-Get Backend (Mock)",
    description="临时模拟后端 - 用于前端开发测试",
    version="0.2.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 数据存储路径
BASE_DIR = Path("D:/pdfcad-get-data")
UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# ============================================================
# 内存存储（mock数据，生产用数据库替换）
# ============================================================

# 存储上传的文件信息：file_id -> {filename, path, size, pages_info, entities}
FILES_DB: dict = {}

# 存储项目信息
PROJECTS_DB: dict = {
    1: {
        "id": 1, "name": "XX高速公路1标段桥梁审图",
        "bridgeName": "XX大桥", "bridgeType": "梁式桥（小箱梁）",
        "totalSpans": 5, "status": "active",
        "createdAt": "2026-03-01 09:00", "updatedAt": "2026-03-15 14:30",
        "drawingSetCount": 1, "conflictCount": 4
    }
}

DRAWING_SETS_DB: dict = {
    1: {
        "id": 1, "projectId": 1,
        "name": "桥梁施工图第一版",
        "uploadAt": "2026-03-01 09:00",
        "processStatus": "done",
        "processProgress": 100,
        "drawingCount": 1,
        "pageCount": 3,
    },
}
DRAWINGS_DB: dict = {
    1: {
        "id": 1, "setId": 1,
        "filename": "总体布置图.pdf",
        "filePath": "",
        "category": "general",
        "pageCount": 3,
        "fileSize": 2048000,
        "pdfType": "vector",
        "titleBlock": {
            "drawingName": "桥梁总体布置图",
            "drawingNumber": "S-01",
            "scale": "1:200",
            "date": "2026-01",
            "designUnit": "XX设计院",
            "specialty": "桥梁",
        },
    },
}
ENTITIES_DB: dict = {}  # entity_id -> entity


def make_mock_entities_for_page(drawing_id: int, page_num: int, filename: str) -> list:
    """为某页生成模拟提取实体（含 bbox 坐标，模拟PDF坐标系）"""
    # PDF 坐标系：原点在左下角，A3图纸约 841x594 点
    # 这里用归一化坐标 (0-1 范围)，渲染时乘以页面尺寸
    entities = []
    base_id = drawing_id * 1000 + page_num * 10

    mock_data = [
        {
            "id": base_id + 1,
            "entity_type": "pier_height",
            "entity_name": f"{page_num}#墩墩高",
            "value": round(10.5 + page_num * 0.8, 1),
            "unit": "m",
            "raw_text": f"{page_num}#墩墩高 {round(10.5 + page_num * 0.8, 1)}m",
            "confidence": 0.92,
            "source_page": page_num,
            "source_drawing_name": filename,
            # bbox: PDF坐标系 [x, y, width, height]，单位为PDF点
            # 注意：PDF坐标原点在左下角
            "bbox": {"x": 180 + (page_num % 3) * 60, "y": 320 + (page_num % 2) * 40, "w": 120, "h": 18},
        },
        {
            "id": base_id + 2,
            "entity_type": "pile_diameter",
            "entity_name": "桩径",
            "value": 1.5,
            "unit": "m",
            "raw_text": "钻孔灌注桩 Φ1500mm",
            "confidence": 0.95,
            "source_page": page_num,
            "source_drawing_name": filename,
            "bbox": {"x": 350 + (page_num % 2) * 80, "y": 280 + page_num * 15, "w": 150, "h": 18},
        },
        {
            "id": base_id + 3,
            "entity_type": "concrete_grade",
            "entity_name": "混凝土强度等级",
            "value": "C35",
            "unit": "",
            "raw_text": f"混凝土 C35，第{page_num}页",
            "confidence": 0.88,
            "source_page": page_num,
            "source_drawing_name": filename,
            "bbox": {"x": 80 + page_num * 20, "y": 450 - page_num * 10, "w": 100, "h": 16},
        },
    ]
    # 每页只保留部分数据，让数据更真实
    return mock_data[:2 + (page_num % 2)]


# 初始化一些示例实体数据（用于前端测试）
for drawing_id, drawing in DRAWINGS_DB.items():
    filename = drawing["filename"]
    for page_num in range(1, drawing["pageCount"] + 1):
        entities = make_mock_entities_for_page(drawing_id, page_num, filename)
        for e in entities:
            ENTITIES_DB[e["id"]] = {**e, "drawingId": drawing_id, "projectId": 1}


# ============================================================
# 基础接口
# ============================================================

@app.get("/health")
async def health():
    return {"status": "ok", "service": "pdfcad-get-backend"}


@app.get("/api")
async def api_root():
    return {"message": "PDFCAD-Get Backend API v0.2"}


# ============================================================
# 认证接口（mock）
# ============================================================

@app.post("/api/auth/login")
async def login(body: dict):
    username = body.get("username", "")
    password = body.get("password", "")
    if username == "admin" and password in ("admin123", "admin"):
        return {
            "code": 200,
            "message": "登录成功",
            "data": {
                "token": "mock-jwt-token-" + uuid.uuid4().hex[:8],
                "accessToken": "mock-jwt-token-" + uuid.uuid4().hex[:8],
                "username": "admin",
                "role": "ADMIN"
            }
        }
    return JSONResponse(status_code=401, content={"code": 401, "message": "用户名或密码错误", "data": None})


# ============================================================
# 项目接口
# ============================================================

@app.get("/api/projects")
async def list_projects():
    projects = list(PROJECTS_DB.values())
    return {"code": 200, "message": "ok", "data": {
        "content": projects,
        "totalElements": len(projects),
        "totalPages": 1, "size": 10, "number": 0
    }}


@app.get("/api/projects/{project_id}")
async def get_project(project_id: int):
    p = PROJECTS_DB.get(project_id)
    if not p:
        return JSONResponse(status_code=404, content={"code": 404, "message": "项目不存在", "data": None})
    return {"code": 200, "message": "ok", "data": p}


@app.post("/api/projects")
async def create_project(body: dict):
    pid = max(PROJECTS_DB.keys(), default=0) + 1
    project = {"id": pid, "createdAt": "2026-03-19", "updatedAt": "2026-03-19",
                "status": "active", "drawingSetCount": 0, "conflictCount": 0, **body}
    PROJECTS_DB[pid] = project
    return {"code": 200, "message": "创建成功", "data": project}


@app.put("/api/projects/{project_id}")
async def update_project(project_id: int, body: dict):
    if project_id not in PROJECTS_DB:
        return JSONResponse(status_code=404, content={"code": 404, "message": "项目不存在", "data": None})
    PROJECTS_DB[project_id].update(body)
    return {"code": 200, "message": "更新成功", "data": PROJECTS_DB[project_id]}


@app.delete("/api/projects/{project_id}")
async def delete_project(project_id: int):
    PROJECTS_DB.pop(project_id, None)
    return {"code": 200, "message": "删除成功", "data": None}


# ============================================================
# 图纸集接口
# ============================================================

@app.get("/api/projects/{project_id}/drawing-sets")
async def list_drawing_sets(project_id: int):
    print(f"[DEBUG] Fetching drawing sets for project_id={project_id}")
    print(f"[DEBUG] DRAWING_SETS_DB keys: {list(DRAWING_SETS_DB.keys())}")
    print(f"[DEBUG] DRAWING_SETS_DB content: {DRAWING_SETS_DB}")
    sets = [s for s in DRAWING_SETS_DB.values() if s["projectId"] == project_id]
    print(f"[DEBUG] Filtered sets: {sets}")
    return {"code": 200, "message": "ok", "data": sets}


@app.post("/api/projects/{project_id}/drawing-sets")
async def create_drawing_set(project_id: int, body: dict):
    sid = max(DRAWING_SETS_DB.keys(), default=0) + 1
    ds = {
        "id": sid, "projectId": project_id,
        "name": body.get("name", "新建图纸集"),
        "uploadAt": "2026-03-19 10:00",
        "processStatus": "pending", "processProgress": 0,
        "drawingCount": 0, "pageCount": 0
    }
    DRAWING_SETS_DB[sid] = ds
    return {"code": 200, "message": "创建成功", "data": ds}


@app.delete("/api/drawing-sets/{set_id}")
async def delete_drawing_set(set_id: int):
    DRAWING_SETS_DB.pop(set_id, None)
    return {"code": 200, "message": "删除成功", "data": None}


# ============================================================
# 图纸上传（支持多文件）
# ============================================================

@app.post("/api/drawing-sets/{set_id}/drawings")
async def upload_drawings(set_id: int, files: List[UploadFile] = File(...)):
    """上传 PDF 文件到图纸集"""
    if set_id not in DRAWING_SETS_DB:
        return JSONResponse(status_code=404, content={"code": 404, "message": "图纸集不存在", "data": None})

    uploaded = []
    for f in files:
        file_id = uuid.uuid4().hex[:8]
        safe_name = re.sub(r'[<>:"/\\|?*]', '_', f.filename or "unknown.pdf")
        file_path = UPLOAD_DIR / f"{file_id}_{safe_name}"
        with open(file_path, "wb") as buf:
            shutil.copyfileobj(f.file, buf)

        drawing_id = max(DRAWINGS_DB.keys(), default=0) + 1
        drawing = {
            "id": drawing_id,
            "setId": set_id,
            "fileId": file_id,
            "filename": f.filename,
            "filePath": str(file_path),
            "category": "general",
            "pageCount": 0,
            "fileSize": file_path.stat().st_size,
            "pdfType": "vector",
            "titleBlock": {
                "drawingName": f.filename.replace(".pdf", "") if f.filename else "未命名",
                "drawingNumber": f"D-{drawing_id:03d}",
                "scale": "1:100", "date": "2026-03",
                "designUnit": "XX设计院", "specialty": "桥梁"
            }
        }
        DRAWINGS_DB[drawing_id] = drawing
        # 存储文件-实体映射
        FILES_DB[file_id] = {
            "filename": f.filename,
            "path": str(file_path),
            "drawing_id": drawing_id,
            "set_id": set_id,
        }
        uploaded.append(drawing)

    # 更新图纸集统计
    DRAWING_SETS_DB[set_id]["drawingCount"] = len([d for d in DRAWINGS_DB.values() if d["setId"] == set_id])
    return {"code": 200, "message": f"成功上传 {len(uploaded)} 个文件", "data": uploaded}


@app.get("/api/drawing-sets/{set_id}/drawings")
async def list_drawings(set_id: int):
    drawings = [d for d in DRAWINGS_DB.values() if d["setId"] == set_id]
    return {"code": 200, "message": "ok", "data": drawings}


@app.get("/api/drawings/{drawing_id}")
async def get_drawing(drawing_id: int):
    d = DRAWINGS_DB.get(drawing_id)
    if not d:
        return JSONResponse(status_code=404, content={"code": 404, "message": "图纸不存在", "data": None})
    return {"code": 200, "message": "ok", "data": d}


# ============================================================
# 图纸处理（mock）
# ============================================================

TASK_STATUS_DB: dict = {}


@app.post("/api/drawing-sets/{set_id}/process")
async def start_process(set_id: int):
    """启动AI处理（mock直接返回完成）"""
    task_id = uuid.uuid4().hex
    drawings = [d for d in DRAWINGS_DB.values() if d["setId"] == set_id]

    # 为每张图纸生成mock的页面和实体数据
    total_pages = 0
    for d in drawings:
        # 模拟3页
        page_count = 3
        d["pageCount"] = page_count
        d["pdfType"] = "vector"
        total_pages += page_count
        # 为每页生成实体
        for p in range(1, page_count + 1):
            entities = make_mock_entities_for_page(d["id"], p, d["filename"])
            for e in entities:
                ENTITIES_DB[e["id"]] = {**e, "drawingId": d["id"], "projectId": 1}

    if set_id in DRAWING_SETS_DB:
        DRAWING_SETS_DB[set_id]["processStatus"] = "done"
        DRAWING_SETS_DB[set_id]["processProgress"] = 100
        DRAWING_SETS_DB[set_id]["pageCount"] = total_pages

    TASK_STATUS_DB[task_id] = {
        "taskId": task_id,
        "drawingSetId": set_id,
        "projectId": 1,
        "status": "completed",
        "progress": 100,
        "currentStep": "完成",
        "message": "处理完成",
        "startedAt": "2026-03-19T10:00:00",
        "completedAt": "2026-03-19T10:01:30",
    }
    return {"code": 200, "message": "处理完成", "data": TASK_STATUS_DB[task_id]}


@app.get("/api/drawing-sets/{set_id}/task-status")
async def get_task_status(set_id: int):
    ds = DRAWING_SETS_DB.get(set_id)
    status = "completed" if (ds and ds.get("processStatus") in ("done", "completed")) else "pending"
    return {"code": 200, "message": "ok", "data": {
        "taskId": "mock-task",
        "drawingSetId": set_id,
        "projectId": 1,
        "status": status,
        "progress": 100 if status == "completed" else 0,
        "currentStep": "完成" if status == "completed" else "等待中",
        "message": "",
        "startedAt": "2026-03-19T10:00:00",
    }}


# ============================================================
# 图纸页面接口
# ============================================================

@app.get("/api/drawings/{drawing_id}/pages")
async def get_drawing_pages(drawing_id: int):
    """获取图纸的页面列表"""
    d = DRAWINGS_DB.get(drawing_id)
    if not d:
        return JSONResponse(status_code=404, content={"code": 404, "message": "图纸不存在", "data": None})

    page_count = d.get("pageCount", 3)
    pages = []
    for i in range(1, page_count + 1):
        page_id = drawing_id * 100 + i
        pages.append({
            "id": page_id,
            "drawingId": drawing_id,
            "pageNumber": i,
            "thumbnailUrl": f"/api/drawing-pages/{page_id}/thumbnail",
            "pdfUrl": f"/api/drawings/{drawing_id}/pdf",
            "extractStatus": "done",
            "confidence": 0.85 + (i % 3) * 0.04,
        })
    return {"code": 200, "message": "ok", "data": pages}


@app.get("/api/drawings/{drawing_id}/pdf")
async def get_drawing_pdf(drawing_id: int):
    """返回图纸的 PDF 文件（用于前端预览）"""
    d = DRAWINGS_DB.get(drawing_id)
    if not d:
        raise HTTPException(status_code=404, detail="图纸不存在")
    file_path = Path(d["filePath"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="PDF文件不存在")
    return FileResponse(
        str(file_path),
        media_type="application/pdf",
        filename=d.get("filename", "drawing.pdf"),
        headers={"Access-Control-Allow-Origin": "*"}
    )


@app.get("/api/drawing-pages/{page_id}/pdf")
async def get_page_pdf(page_id: int):
    """返回某页的 PDF（简化实现：返回整个文件，前端用 initialPage 翻页）"""
    drawing_id = page_id // 100
    return await get_drawing_pdf(drawing_id)


@app.get("/api/drawing-pages/{page_id}/thumbnail")
async def get_page_thumbnail(page_id: int):
    """缩略图（mock返回空图）"""
    raise HTTPException(status_code=404, detail="暂无缩略图")


# ============================================================
# 提取实体接口（含 bbox 坐标，核心！）
# ============================================================

@app.get("/api/drawings/{drawing_id}/entities")
async def get_drawing_entities(drawing_id: int):
    """获取图纸的所有提取实体，包含 bbox 坐标"""
    d = DRAWINGS_DB.get(drawing_id)
    if not d:
        return JSONResponse(status_code=404, content={"code": 404, "message": "图纸不存在", "data": None})
    entities = [e for e in ENTITIES_DB.values() if e.get("drawingId") == drawing_id]
    return {"code": 200, "message": "ok", "data": entities}


@app.get("/api/drawings/{drawing_id}/pages/{page_num}/entities")
async def get_page_entities(drawing_id: int, page_num: int):
    """获取某页的提取实体"""
    entities = [
        e for e in ENTITIES_DB.values()
        if e.get("drawingId") == drawing_id and e.get("source_page") == page_num
    ]
    return {"code": 200, "message": "ok", "data": entities}


@app.get("/api/projects/{project_id}/entities")
async def list_project_entities(project_id: int, entityType: str = None, page: int = 0, size: int = 50):
    """获取项目所有实体（支持分页）"""
    entities = [e for e in ENTITIES_DB.values() if e.get("projectId") == project_id]
    if entityType:
        entities = [e for e in entities if e.get("entity_type") == entityType]
    start = page * size
    end = start + size
    return {"code": 200, "message": "ok", "data": {
        "content": entities[start:end],
        "totalElements": len(entities),
        "totalPages": math.ceil(len(entities) / size) if size > 0 else 1,
        "size": size, "number": page
    }}


# ============================================================
# 冲突检测接口（mock）
# ============================================================

MOCK_CONFLICTS = [
    {
        "id": 1, "projectId": 1, "ruleId": "GEO-005", "severity": "ERROR",
        "title": "3#墩墩高在立面图与横断面图不一致",
        "description": "立面图(S-12)标注3#墩墩高为12.5m，横断面图(S-15)标注为12.3m，差值0.2m超过容差5cm。",
        "affectedEntityIds": [1001, 1002], "affectedPageIds": [1, 2],
        "suggestion": "请核查两处图纸，确认正确高度后出具变更说明。",
        "status": "open", "reviewerNote": "", "createdAt": "2026-03-15 10:30",
        "affectedEntities": [
            {
                "id": 1001, "entityType": "pier_height", "entityName": "3#墩墩高",
                "value": 12.5, "unit": "m", "rawText": "3#墩墩高 12.5m",
                "sourcePageId": 101, "sourcePageNumber": 1, "sourceDrawingName": "立面图",
                "confidence": 0.92,
                "bbox": {"x": 180, "y": 320, "w": 120, "h": 18}
            }
        ]
    },
    {
        "id": 2, "projectId": 1, "ruleId": "ELV-001", "severity": "ERROR",
        "title": "桥面标高与墩顶标高逻辑不符",
        "description": "桥面标高31.5m，建筑高1.95m，推算墩顶标高应为29.55m，图纸标注29.2m。",
        "affectedEntityIds": [2001, 2002], "affectedPageIds": [1],
        "suggestion": "请核查桥面标高、梁高与铺装厚度数据，确认墩顶标高。",
        "status": "open", "reviewerNote": "", "createdAt": "2026-03-15 10:30",
        "affectedEntities": []
    },
    {
        "id": 3, "projectId": 1, "ruleId": "MAT-001", "severity": "WARNING",
        "title": "桩基混凝土强度等级标注不一致",
        "description": "设计说明标注桩基为C35，桩基构造图标注为C30，两处不一致。",
        "affectedEntityIds": [3001, 3002], "affectedPageIds": [2, 3],
        "suggestion": "请设计院确认桩基混凝土强度等级，统一标注。",
        "status": "open", "reviewerNote": "", "createdAt": "2026-03-15 10:30",
        "affectedEntities": []
    },
    {
        "id": 4, "projectId": 1, "ruleId": "QTY-001", "severity": "WARNING",
        "title": "数量表桩径与构造图不一致",
        "description": "工程数量表中桩径使用1.2m，但桩基构造图标注Φ1500mm，差值0.3m。",
        "affectedEntityIds": [4001, 4002], "affectedPageIds": [2],
        "suggestion": "请核查数量表与构造图，使用正确的桩径重新计算工程量。",
        "status": "confirmed", "reviewerNote": "已与设计院确认，构造图正确，数量表为笔误，已出具勘误。",
        "createdAt": "2026-03-15 10:30", "affectedEntities": []
    },
]


@app.get("/api/projects/{project_id}/conflicts")
async def list_conflicts(project_id: int, severity: str = None, status: str = None, page: int = 0, size: int = 20):
    conflicts = MOCK_CONFLICTS
    if severity:
        conflicts = [c for c in conflicts if c["severity"] == severity]
    if status:
        conflicts = [c for c in conflicts if c["status"] == status]
    start = page * size
    return {"code": 200, "message": "ok", "data": {
        "content": conflicts[start:start + size],
        "totalElements": len(conflicts),
        "totalPages": 1, "size": size, "number": page
    }}


@app.put("/api/conflicts/{conflict_id}")
async def update_conflict(conflict_id: int, body: dict):
    for c in MOCK_CONFLICTS:
        if c["id"] == conflict_id:
            c.update(body)
            return {"code": 200, "message": "ok", "data": c}
    return JSONResponse(status_code=404, content={"code": 404, "message": "冲突不存在", "data": None})


@app.post("/api/projects/{project_id}/conflicts/check")
async def run_conflict_check(project_id: int):
    return {"code": 200, "message": "检测完成", "data": {"taskId": uuid.uuid4().hex, "status": "completed"}}


@app.get("/api/projects/{project_id}/conflicts/summary")
async def get_conflict_summary(project_id: int):
    return {"code": 200, "message": "ok", "data": {
        "total": 4, "error": 2, "warning": 2, "info": 0,
        "open": 3, "confirmed": 1, "ignored": 0
    }}


@app.get("/api/projects/{project_id}/conflicts/report")
async def export_conflict_report(project_id: int):
    content = b"%PDF-1.4 Mock Report"
    from fastapi.responses import Response
    return Response(content=content, media_type="application/pdf",
                    headers={"Content-Disposition": "attachment; filename=report.pdf"})


# ============================================================
# 工程量接口（mock，含数据来源 bbox 信息）
# ============================================================

MOCK_QUANTITIES = [
    {
        "id": 1, "projectId": 1, "componentType": "pile",
        "itemName": "钻孔灌注桩（Φ1500mm）", "unit": "m³",
        "quantity": 1357.17, "formula": "V = π × (D/2)² × L × N",
        "inputParams": {"D": 1.5, "L": 28, "N": 24},
        "dataSources": [
            {
                "field": "桩径D", "value": 1.5, "sourcePage": 1,
                "sourceDrawingName": "桩基构造图", "confidence": 0.95,
                # 扩展：带上源图纸ID和bbox，用于点击跳转
                "sourceDrawingId": None,  # 运行时填充
                "bbox": {"x": 350, "y": 280, "w": 150, "h": 18}
            },
            {
                "field": "桩长L", "value": 28, "sourcePage": 1,
                "sourceDrawingName": "桩基构造图", "confidence": 0.92,
                "sourceDrawingId": None,
                "bbox": {"x": 350, "y": 310, "w": 120, "h": 18}
            },
        ],
        "confidence": 0.95, "isManual": False,
    },
    {
        "id": 2, "projectId": 1, "componentType": "cap",
        "itemName": "桩基承台（矩形）", "unit": "m³",
        "quantity": 468.0, "formula": "V = L × W × H × N",
        "inputParams": {"L": 7.8, "W": 4.5, "H": 2.0, "N": 4},
        "dataSources": [
            {
                "field": "承台长L", "value": 7.8, "sourcePage": 2,
                "sourceDrawingName": "承台构造图", "confidence": 0.93,
                "sourceDrawingId": None,
                "bbox": {"x": 180, "y": 350, "w": 140, "h": 18}
            },
            {
                "field": "承台宽W", "value": 4.5, "sourcePage": 2,
                "sourceDrawingName": "承台构造图", "confidence": 0.91,
                "sourceDrawingId": None,
                "bbox": {"x": 180, "y": 375, "w": 140, "h": 18}
            },
        ],
        "confidence": 0.91, "isManual": False,
    },
    {
        "id": 3, "projectId": 1, "componentType": "pier",
        "itemName": "圆柱式墩柱（Φ1.5m）", "unit": "m³",
        "quantity": 282.74, "formula": "V = π × (D/2)² × H × N_per_pier × N_pier",
        "inputParams": {"D": 1.5, "avgH": 10.5, "N_per": 2, "N_pier": 4},
        "dataSources": [
            {
                "field": "墩柱直径D", "value": 1.5, "sourcePage": 1,
                "sourceDrawingName": "墩柱构造图", "confidence": 0.96,
                "sourceDrawingId": None,
                "bbox": {"x": 220, "y": 300, "w": 130, "h": 18}
            },
            {
                "field": "平均墩高H", "value": 10.5, "sourcePage": 1,
                "sourceDrawingName": "立面图", "confidence": 0.88,
                "sourceDrawingId": None,
                "bbox": {"x": 180, "y": 320, "w": 120, "h": 18}
            },
        ],
        "confidence": 0.88, "isManual": False,
    },
]


@app.get("/api/projects/{project_id}/quantities")
async def list_quantities(project_id: int, componentType: str = None):
    items = MOCK_QUANTITIES
    if componentType:
        items = [q for q in items if q["componentType"] == componentType]
    # 尝试填充 sourceDrawingId
    drawings = list(DRAWINGS_DB.values())
    for item in items:
        for ds in item.get("dataSources", []):
            if ds.get("sourceDrawingId") is None and drawings:
                ds["sourceDrawingId"] = drawings[0]["id"]
    return {"code": 200, "message": "ok", "data": items}


@app.put("/api/quantities/{quantity_id}")
async def update_quantity(quantity_id: int, body: dict):
    for q in MOCK_QUANTITIES:
        if q["id"] == quantity_id:
            q.update(body)
            q["isManual"] = True
            return {"code": 200, "message": "ok", "data": q}
    return JSONResponse(status_code=404, content={"code": 404, "message": "不存在", "data": None})


@app.post("/api/projects/{project_id}/quantities/calculate")
async def recalculate_quantities(project_id: int):
    return {"code": 200, "message": "计算完成", "data": {"taskId": uuid.uuid4().hex, "status": "completed"}}


@app.get("/api/projects/{project_id}/quantities/export")
async def export_quantities_excel(project_id: int):
    content = b"mock excel"
    from fastapi.responses import Response
    return Response(content=content,
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": "attachment; filename=quantities.xlsx"})


@app.get("/api/projects/{project_id}/quantities/summary")
async def get_quantities_summary(project_id: int):
    return {"code": 200, "message": "ok", "data": {
        "componentTypes": ["pile", "cap", "pier"],
        "totalByType": {
            "pile": {"quantity": 1357.17, "unit": "m³"},
            "cap": {"quantity": 468.0, "unit": "m³"},
            "pier": {"quantity": 282.74, "unit": "m³"},
        }
    }}


# ============================================================
# 旧版上传接口（兼容）
# ============================================================

@app.post("/api/uploads")
async def upload_file_legacy(file: UploadFile = File(...)):
    """旧版单文件上传接口"""
    try:
        file_id = uuid.uuid4().hex[:8]
        safe_name = re.sub(r'[<>:"/\\|?*]', '_', file.filename or "unknown.pdf")
        file_path = UPLOAD_DIR / f"{file_id}_{safe_name}"
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        return {
            "code": 200,
            "message": "Upload successful",
            "data": {
                "filename": file.filename,
                "file_id": file_id,
                "size": file.size,
                "path": str(file_path)
            }
        }
    except Exception as e:
        return {"code": 500, "message": f"Upload failed: {str(e)}", "data": None}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080, reload=False)
