"""
AI 服务路由汇总
"""
from fastapi import APIRouter

from api.process import router as process_router
from api.extract import router as extract_router
from api.conflict import router as conflict_router
from api.quantity import router as quantity_router
from api.report import router as report_router

# 注意：main.py 已经在 include_router 时加了 prefix="/v1"，这里不再重复
api_router = APIRouter()
api_router.include_router(process_router, prefix="/process")
api_router.include_router(extract_router)
api_router.include_router(conflict_router)
api_router.include_router(quantity_router)
api_router.include_router(report_router)

