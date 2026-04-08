-- =============================================================
-- PDFCAD-Get 数据库初始化迁移脚本
-- Version: V1
-- Created: 2026-03-17
-- =============================================================

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(100) NOT NULL UNIQUE,
    password        VARCHAR(255) NOT NULL,
    nickname        VARCHAR(100),
    email           VARCHAR(200),
    role            VARCHAR(50) DEFAULT 'USER',
    enabled         BOOLEAN DEFAULT TRUE,
    last_login_at   TIMESTAMP,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- 项目表
CREATE TABLE IF NOT EXISTS projects (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    bridge_name     VARCHAR(200),
    bridge_type     VARCHAR(100),
    total_spans     INTEGER,
    description     TEXT,
    location        VARCHAR(200),
    design_unit     VARCHAR(200),
    status          VARCHAR(20) DEFAULT 'active',
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- 图纸集表
CREATE TABLE IF NOT EXISTS drawing_sets (
    id               BIGSERIAL PRIMARY KEY,
    project_id       BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name             VARCHAR(200) NOT NULL,
    description      TEXT,
    process_status   VARCHAR(50) DEFAULT 'PENDING',
    process_progress INTEGER DEFAULT 0,
    current_task_id  VARCHAR(100),
    created_at       TIMESTAMP DEFAULT NOW(),
    updated_at       TIMESTAMP DEFAULT NOW()
);

-- 图纸文件表
CREATE TABLE IF NOT EXISTS drawings (
    id              BIGSERIAL PRIMARY KEY,
    drawing_set_id  BIGINT NOT NULL REFERENCES drawing_sets(id) ON DELETE CASCADE,
    file_name       VARCHAR(500) NOT NULL,
    file_path       VARCHAR(1000),
    file_size       BIGINT,
    mime_type       VARCHAR(100),
    pdf_type        VARCHAR(50) DEFAULT 'UNKNOWN',
    title_block     JSONB,
    uploaded_at     TIMESTAMP DEFAULT NOW()
);

-- 图纸页面表（每页单独存储 OCR 结果）
CREATE TABLE IF NOT EXISTS drawing_pages (
    id              BIGSERIAL PRIMARY KEY,
    drawing_id      BIGINT NOT NULL REFERENCES drawings(id) ON DELETE CASCADE,
    page_number     INTEGER NOT NULL,
    raw_text        TEXT,
    extracted_data  TEXT,
    confidence      DOUBLE PRECISION DEFAULT 0,
    thumbnail_path  VARCHAR(1000),
    extract_status  VARCHAR(20) DEFAULT 'pending',
    created_at      TIMESTAMP DEFAULT NOW()
);

-- 桥梁实体表（提取的参数）
CREATE TABLE IF NOT EXISTS bridge_entities (
    id              BIGSERIAL PRIMARY KEY,
    project_id      BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    source_page_id  BIGINT REFERENCES drawing_pages(id),
    entity_type     VARCHAR(100) NOT NULL,
    entity_name     VARCHAR(200),
    value           VARCHAR(500),
    unit            VARCHAR(20),
    raw_text        VARCHAR(500),
    confidence      DOUBLE PRECISION DEFAULT 0,
    created_at      TIMESTAMP DEFAULT NOW()
);

-- 冲突记录表
CREATE TABLE IF NOT EXISTS conflict_items (
    id                  BIGSERIAL PRIMARY KEY,
    project_id          BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    rule_id             VARCHAR(50) NOT NULL,
    rule_category       VARCHAR(20),
    description         TEXT NOT NULL,
    severity            VARCHAR(20) DEFAULT 'MINOR',
    status              VARCHAR(20) DEFAULT 'OPEN',
    affected_entity_ids TEXT DEFAULT '[]',
    expected_value      VARCHAR(500),
    actual_value        VARCHAR(500),
    comment             TEXT,
    created_at          TIMESTAMP DEFAULT NOW(),
    updated_at          TIMESTAMP DEFAULT NOW()
);

-- 工程量表
CREATE TABLE IF NOT EXISTS quantity_items (
    id              BIGSERIAL PRIMARY KEY,
    project_id      BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    component_type  VARCHAR(100) NOT NULL,
    component_name  VARCHAR(200),
    quantity        DOUBLE PRECISION,
    unit            VARCHAR(50) DEFAULT 'm³',
    formula         TEXT,
    input_params    TEXT DEFAULT '{}',
    data_sources    TEXT DEFAULT '[]',
    confidence      DOUBLE PRECISION DEFAULT 0,
    manual_override BOOLEAN DEFAULT FALSE,
    override_reason TEXT,
    created_at      TIMESTAMP DEFAULT NOW(),
    updated_at      TIMESTAMP DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_drawing_sets_project_id ON drawing_sets(project_id);
CREATE INDEX IF NOT EXISTS idx_drawings_drawing_set_id ON drawings(drawing_set_id);
CREATE INDEX IF NOT EXISTS idx_drawing_pages_drawing_id ON drawing_pages(drawing_id);
CREATE INDEX IF NOT EXISTS idx_bridge_entities_project_id ON bridge_entities(project_id);
CREATE INDEX IF NOT EXISTS idx_bridge_entities_entity_type ON bridge_entities(entity_type);
CREATE INDEX IF NOT EXISTS idx_conflict_items_project_id ON conflict_items(project_id);
CREATE INDEX IF NOT EXISTS idx_conflict_items_severity ON conflict_items(severity);
CREATE INDEX IF NOT EXISTS idx_conflict_items_status ON conflict_items(status);
CREATE INDEX IF NOT EXISTS idx_quantity_items_project_id ON quantity_items(project_id);
CREATE INDEX IF NOT EXISTS idx_quantity_items_component_type ON quantity_items(component_type);

-- 初始化管理员账户（密码: admin123，BCrypt 加密）
INSERT INTO users (username, password, nickname, role)
VALUES ('admin', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBpwTvyV6zHAue', '管理员', 'ADMIN')
ON CONFLICT (username) DO NOTHING;
