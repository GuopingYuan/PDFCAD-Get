-- PDFCAD-Get 数据库初始化脚本
-- 由 Flyway 管理版本迁移

-- 项目表
CREATE TABLE IF NOT EXISTS projects (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(200) NOT NULL,
    bridge_name VARCHAR(200),
    bridge_type VARCHAR(100),
    total_spans INTEGER,
    status      VARCHAR(20) DEFAULT 'active',
    description TEXT,
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW()
);

-- 图纸集表
CREATE TABLE IF NOT EXISTS drawing_sets (
    id               BIGSERIAL PRIMARY KEY,
    project_id       BIGINT REFERENCES projects(id) ON DELETE CASCADE,
    name             VARCHAR(200),
    upload_at        TIMESTAMP DEFAULT NOW(),
    process_status   VARCHAR(20) DEFAULT 'pending',
    process_progress INTEGER DEFAULT 0,
    current_task_id  VARCHAR(100)
);

-- 图纸文件表
CREATE TABLE IF NOT EXISTS drawings (
    id          BIGSERIAL PRIMARY KEY,
    set_id      BIGINT REFERENCES drawing_sets(id) ON DELETE CASCADE,
    filename    VARCHAR(300),
    file_path   VARCHAR(500),
    file_size   BIGINT,
    category    VARCHAR(50),
    page_count  INTEGER,
    pdf_type    VARCHAR(20),
    title_block JSONB
);

-- 图纸页面表
CREATE TABLE IF NOT EXISTS drawing_pages (
    id             BIGSERIAL PRIMARY KEY,
    drawing_id     BIGINT REFERENCES drawings(id) ON DELETE CASCADE,
    page_number    INTEGER,
    thumbnail_path VARCHAR(500),
    extract_status VARCHAR(20) DEFAULT 'pending',
    confidence     NUMERIC(4,3),
    extracted_data JSONB,
    raw_text       TEXT,
    created_at     TIMESTAMP DEFAULT NOW()
);

-- 桥梁实体表
CREATE TABLE IF NOT EXISTS bridge_entities (
    id             BIGSERIAL PRIMARY KEY,
    project_id     BIGINT REFERENCES projects(id) ON DELETE CASCADE,
    entity_type    VARCHAR(100) NOT NULL,
    entity_name    VARCHAR(200),
    value          NUMERIC(15,4),
    unit           VARCHAR(20),
    raw_text       VARCHAR(500),
    source_page_id BIGINT REFERENCES drawing_pages(id),
    confidence     NUMERIC(4,3),
    bbox           JSONB,
    created_at     TIMESTAMP DEFAULT NOW()
);

-- 冲突检测结果表
CREATE TABLE IF NOT EXISTS conflict_items (
    id                   BIGSERIAL PRIMARY KEY,
    project_id           BIGINT REFERENCES projects(id) ON DELETE CASCADE,
    rule_id              VARCHAR(50),
    severity             VARCHAR(20),
    title                VARCHAR(300),
    description          TEXT,
    affected_entity_ids  JSONB,
    affected_page_ids    JSONB,
    suggestion           TEXT,
    status               VARCHAR(20) DEFAULT 'open',
    reviewer_note        TEXT,
    created_at           TIMESTAMP DEFAULT NOW()
);

-- 工程量记录表
CREATE TABLE IF NOT EXISTS quantity_items (
    id             BIGSERIAL PRIMARY KEY,
    project_id     BIGINT REFERENCES projects(id) ON DELETE CASCADE,
    component_type VARCHAR(100),
    item_name      VARCHAR(200),
    unit           VARCHAR(20),
    quantity       NUMERIC(14,3),
    formula        TEXT,
    input_params   JSONB,
    data_sources   JSONB,
    confidence     NUMERIC(4,3),
    is_manual      BOOLEAN DEFAULT FALSE
);

-- 索引优化
CREATE INDEX IF NOT EXISTS idx_bridge_entities_project ON bridge_entities(project_id);
CREATE INDEX IF NOT EXISTS idx_bridge_entities_type ON bridge_entities(entity_type);
CREATE INDEX IF NOT EXISTS idx_conflict_items_project ON conflict_items(project_id);
CREATE INDEX IF NOT EXISTS idx_conflict_items_severity ON conflict_items(severity);
CREATE INDEX IF NOT EXISTS idx_quantity_items_project ON quantity_items(project_id);
CREATE INDEX IF NOT EXISTS idx_drawing_pages_drawing ON drawing_pages(drawing_id);

-- 示例数据（可选）
INSERT INTO projects (name, bridge_name, bridge_type, total_spans, status)
VALUES ('示例项目-XX大桥', 'XX大桥', '梁式桥（小箱梁）', 5, 'active')
ON CONFLICT DO NOTHING;
