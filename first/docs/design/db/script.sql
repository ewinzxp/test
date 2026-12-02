-- =============================================================================
-- 辰光 Agent 平台 — 建库建表脚本（SQLite / MVP 版本）
-- -----------------------------------------------------------------------------
-- 适用版本：PROJECT_PRD_V3（RBAC）+ docs/design/plans 全部模块实施计划
-- 数据库方言：SQLite 3（当前 MVP 默认）
-- 上线迁移：生产环境使用 MySQL，见同目录 script_mysql.sql
-- 字符集：SQLite 固定 UTF-8，无需声明
-- 执行方式：
--   sqlite3 chenguang.db < script.sql
--   或在 DBeaver / Navicat / PyCharm 中直接运行
-- 说明：
--   1. 本脚本只负责结构，不含业务数据；初始化数据见 init_data.sql
--   2. SQLite 默认不启用外键约束，脚本第一行已开启（仅对当前连接有效，
--      应用侧仍需 PRAGMA foreign_keys=ON，详见《数据库设计文档》第 9 节）
--   3. updated_at 由应用层 SQLAlchemy 的 onupdate 维护；MySQL 版脚本使用
--      ON UPDATE CURRENT_TIMESTAMP 由数据库维护，两者行为一致
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- 1. 用户表 users
-- -----------------------------------------------------------------------------
CREATE TABLE users (
    id              INTEGER      NOT NULL PRIMARY KEY,
    username        VARCHAR(50)  NOT NULL,
    email           VARCHAR(100) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    is_active       BOOLEAN      NOT NULL DEFAULT 1,
    is_superuser    BOOLEAN      NOT NULL DEFAULT 0,
    last_login      DATETIME,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX ix_users_username ON users (username);
CREATE UNIQUE INDEX ix_users_email    ON users (email);

-- -----------------------------------------------------------------------------
-- 2. 角色表 roles
-- -----------------------------------------------------------------------------
CREATE TABLE roles (
    id          INTEGER      NOT NULL PRIMARY KEY,
    code        VARCHAR(100) NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(200),
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX ix_roles_code ON roles (code);

-- -----------------------------------------------------------------------------
-- 3. 权限表 permissions
-- -----------------------------------------------------------------------------
CREATE TABLE permissions (
    id          INTEGER      NOT NULL PRIMARY KEY,
    code        VARCHAR(100) NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(200),
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX ix_permissions_code ON permissions (code);

-- -----------------------------------------------------------------------------
-- 4. 用户-角色关联表 user_roles（复合主键天然防重）
-- -----------------------------------------------------------------------------
CREATE TABLE user_roles (
    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL,
    PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
);

CREATE INDEX ix_user_roles_role_id ON user_roles (role_id);

-- -----------------------------------------------------------------------------
-- 5. 角色-权限关联表 role_permissions（复合主键天然防重）
-- -----------------------------------------------------------------------------
CREATE TABLE role_permissions (
    role_id       BIGINT NOT NULL,
    permission_id BIGINT NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_role_permissions_role       FOREIGN KEY (role_id)       REFERENCES roles (id)       ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
);

CREATE INDEX ix_role_permissions_permission_id ON role_permissions (permission_id);

-- -----------------------------------------------------------------------------
-- 6. 模型供应商表 model_providers
-- -----------------------------------------------------------------------------
CREATE TABLE model_providers (
    id          INTEGER      NOT NULL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    type        VARCHAR(50)  NOT NULL,
    status      VARCHAR(50)  NOT NULL DEFAULT 'disconnected',
    endpoint    VARCHAR(500) NOT NULL,
    api_key     TEXT,
    description VARCHAR(500),
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_model_providers_status ON model_providers (status);

-- -----------------------------------------------------------------------------
-- 7. 大语言模型表 models
-- -----------------------------------------------------------------------------
CREATE TABLE models (
    id             INTEGER       NOT NULL PRIMARY KEY,
    name           VARCHAR(100)  NOT NULL,
    model_id       VARCHAR(100)  NOT NULL,
    provider_id    BIGINT        NOT NULL,
    capabilities   VARCHAR(500),
    context_length INTEGER       NOT NULL DEFAULT 4096,
    status         VARCHAR(50)   NOT NULL DEFAULT 'available',
    input_price    NUMERIC(10, 6) NOT NULL DEFAULT 0,
    output_price   NUMERIC(10, 6) NOT NULL DEFAULT 0,
    currency       VARCHAR(10)   NOT NULL DEFAULT 'USD',
    is_default     BOOLEAN       NOT NULL DEFAULT 0,
    description    TEXT,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_models_provider FOREIGN KEY (provider_id)
        REFERENCES model_providers (id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX ix_models_model_id    ON models (model_id);
CREATE INDEX        ix_models_provider_id ON models (provider_id);
CREATE INDEX        ix_models_status      ON models (status);

-- -----------------------------------------------------------------------------
-- 8. Prompt 模板表 prompts
-- -----------------------------------------------------------------------------
CREATE TABLE prompts (
    id          INTEGER      NOT NULL PRIMARY KEY,
    name        VARCHAR(200) NOT NULL,
    description VARCHAR(500),
    category    VARCHAR(50)  NOT NULL DEFAULT 'general',
    tags        JSON,
    content     TEXT         NOT NULL,
    variables   JSON,
    version     VARCHAR(50)  NOT NULL DEFAULT 'v0.1',
    status      VARCHAR(50)  NOT NULL DEFAULT 'draft',
    created_by  VARCHAR(100),
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_prompts_category ON prompts (category);
CREATE INDEX ix_prompts_status   ON prompts (status);

-- -----------------------------------------------------------------------------
-- 9. Prompt 版本表 prompt_versions
-- -----------------------------------------------------------------------------
CREATE TABLE prompt_versions (
    id           INTEGER      NOT NULL PRIMARY KEY,
    prompt_id    BIGINT       NOT NULL,
    version      VARCHAR(50)  NOT NULL,
    content      TEXT         NOT NULL,
    changelog    VARCHAR(500),
    is_current   BOOLEAN      NOT NULL DEFAULT 0,
    published_by VARCHAR(100),
    published_at DATETIME,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_prompt_versions_prompt FOREIGN KEY (prompt_id)
        REFERENCES prompts (id) ON DELETE CASCADE
);

CREATE INDEX ix_prompt_versions_prompt_id ON prompt_versions (prompt_id);

-- -----------------------------------------------------------------------------
-- 10. 知识库表 knowledge_bases
-- -----------------------------------------------------------------------------
CREATE TABLE knowledge_bases (
    id                   INTEGER      NOT NULL PRIMARY KEY,
    name                 VARCHAR(200) NOT NULL,
    description          VARCHAR(500),
    status               VARCHAR(50)  NOT NULL DEFAULT 'empty',
    document_count       INTEGER      NOT NULL DEFAULT 0,
    segment_count        INTEGER      NOT NULL DEFAULT 0,
    embedding_model      VARCHAR(100) NOT NULL DEFAULT 'text-embedding-ada-002',
    chunk_method         VARCHAR(20)  NOT NULL DEFAULT 'fixed',
    chunk_size           INTEGER      NOT NULL DEFAULT 500,
    chunk_overlap        INTEGER      NOT NULL DEFAULT 50,
    retrieval_strategy   VARCHAR(20)  NOT NULL DEFAULT 'hybrid',
    top_k                INTEGER      NOT NULL DEFAULT 5,
    similarity_threshold FLOAT        NOT NULL DEFAULT 0.7,
    created_by           VARCHAR(100),
    created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_knowledge_bases_status ON knowledge_bases (status);

-- -----------------------------------------------------------------------------
-- 11. 知识库文档表 documents
-- -----------------------------------------------------------------------------
CREATE TABLE documents (
    id                INTEGER      NOT NULL PRIMARY KEY,
    knowledge_base_id BIGINT       NOT NULL,
    file_name         VARCHAR(500) NOT NULL,
    file_type         VARCHAR(50)  NOT NULL,
    file_size         VARCHAR(50),
    minio_path        VARCHAR(1000),
    status            VARCHAR(50)  NOT NULL DEFAULT 'pending',
    segment_count     INTEGER      NOT NULL DEFAULT 0,
    word_count        INTEGER      NOT NULL DEFAULT 0,
    error_message     TEXT,
    uploaded_by       VARCHAR(100),
    processed_at      DATETIME,
    created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_documents_kb FOREIGN KEY (knowledge_base_id)
        REFERENCES knowledge_bases (id) ON DELETE CASCADE
);

CREATE INDEX ix_documents_kb_id  ON documents (knowledge_base_id);
CREATE INDEX ix_documents_status ON documents (status);

-- -----------------------------------------------------------------------------
-- 12. 文档分段表 segments
-- -----------------------------------------------------------------------------
CREATE TABLE segments (
    id                INTEGER  NOT NULL PRIMARY KEY,
    knowledge_base_id BIGINT   NOT NULL,
    document_id       BIGINT   NOT NULL,
    position          INTEGER  NOT NULL,
    content           TEXT     NOT NULL,
    word_count        INTEGER  NOT NULL DEFAULT 0,
    token_count       INTEGER  NOT NULL DEFAULT 0,
    hit_count         INTEGER  NOT NULL DEFAULT 0,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_segments_kb FOREIGN KEY (knowledge_base_id)
        REFERENCES knowledge_bases (id) ON DELETE CASCADE,
    CONSTRAINT fk_segments_document FOREIGN KEY (document_id)
        REFERENCES documents (id) ON DELETE CASCADE
);

CREATE INDEX ix_segments_kb_id            ON segments (knowledge_base_id);
CREATE INDEX ix_segments_document_position ON segments (document_id, position);

-- -----------------------------------------------------------------------------
-- 13. 工具表 tools
-- -----------------------------------------------------------------------------
CREATE TABLE tools (
    id                  INTEGER      NOT NULL PRIMARY KEY,
    name                VARCHAR(200) NOT NULL,
    description         TEXT,
    type                VARCHAR(50)  NOT NULL,
    status              VARCHAR(50)  NOT NULL DEFAULT 'disabled',
    config              JSON,
    function_definition JSON,
    call_count_7d       INTEGER      NOT NULL DEFAULT 0,
    success_rate        NUMERIC(5, 2) NOT NULL DEFAULT 0,
    avg_latency         INTEGER      NOT NULL DEFAULT 0,
    created_by          VARCHAR(100),
    created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX ix_tools_name   ON tools (name);
CREATE INDEX        ix_tools_status ON tools (status);

-- -----------------------------------------------------------------------------
-- 14. Agent 表 agents
-- -----------------------------------------------------------------------------
CREATE TABLE agents (
    id            INTEGER      NOT NULL PRIMARY KEY,
    name          VARCHAR(200) NOT NULL,
    description   TEXT,
    type          VARCHAR(50)  NOT NULL,
    status        VARCHAR(50)  NOT NULL DEFAULT 'draft',
    model_id      BIGINT,
    config        JSON,
    success_rate  NUMERIC(5, 2) NOT NULL DEFAULT 0,
    call_count_7d INTEGER      NOT NULL DEFAULT 0,
    version       VARCHAR(50)  NOT NULL DEFAULT 'v0.1',
    created_by    VARCHAR(100),
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_agents_model FOREIGN KEY (model_id)
        REFERENCES models (id) ON DELETE SET NULL
);

CREATE INDEX ix_agents_model_id ON agents (model_id);
CREATE INDEX ix_agents_status   ON agents (status);

-- -----------------------------------------------------------------------------
-- 15. Agent 版本表 agent_versions
-- -----------------------------------------------------------------------------
CREATE TABLE agent_versions (
    id           INTEGER      NOT NULL PRIMARY KEY,
    agent_id     BIGINT       NOT NULL,
    version      VARCHAR(50)  NOT NULL,
    config       JSON,
    changelog    VARCHAR(500),
    is_current   BOOLEAN      NOT NULL DEFAULT 0,
    published_by VARCHAR(100),
    published_at DATETIME,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_agent_versions_agent FOREIGN KEY (agent_id)
        REFERENCES agents (id) ON DELETE CASCADE
);

CREATE INDEX ix_agent_versions_agent_id ON agent_versions (agent_id);

-- =============================================================================
-- 脚本结束：共 15 张表、6 张业务主表之外含 2 张 RBAC 关联表
-- =============================================================================
