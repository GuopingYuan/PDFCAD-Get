"""
AI 服务配置
"""
from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # 服务配置
    HOST: str = "0.0.0.0"
    PORT: int = 18000
    DEBUG: bool = False

    # 数据库
    DATABASE_URL: str = "postgresql+psycopg2://pdfcad:pdfcad123@localhost:5432/pdfcad_get"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # 文件存储
    STORAGE_BASE_PATH: str = "D:/pdfcad-get-data"

    # OCR 配置
    OCR_ENGINE: str = "paddleocr"  # paddleocr | tesseract
    OCR_LANG: str = "ch"
    CONFIDENCE_THRESHOLD: float = 0.7  # 低于此值触发大模型辅助
    PDF_RENDER_DPI: int = 300
    MAX_CONCURRENT_PAGES: int = 4

    # 大模型配置
    LLM_PROVIDER: Optional[str] = None  # qwen | openai | None
    QWEN_API_KEY: Optional[str] = None
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
