-- =============================================================================
-- 辰光 Agent 平台 — 建库建表脚本（MySQL / 生产版本）
-- -----------------------------------------------------------------------------
-- 适用版本：PROJECT_PRD_V3（RBAC）+ docs/design/plans 全部模块实施计划
-- 数据库方言：MySQL 8.0（兼容 5.7；JSON 类型要求 5.7+）
-- MVP 阶段使用 SQLite，见同目录 script.sql；上线切换时执行本脚本
-- 字符集：utf8mb4 / utf8mb4_unicode_ci（中文、Emoji 安全）
-- 执行方式：
--   mysql -u root -p < script_mysql.sql
-- 说明：
--   1. 本脚本只负责结构；初始化数据见 init_data_mysql.sql
--   2. updated_at 由 ON UPDATE CURRENT_TIMESTAMP 自动维护
--   3. 与 SQLite 版差异见《数据库设计文档》第 12 节
-- =============================================================================

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS chenguang
    DEFAULT CHARACTER SET utf8mb4
    DEFAULT COLLATE utf8mb4_unicode_ci;

USE chenguang;

-- -----------------------------------------------------------------------------
-- 1. 用户表 users
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id              BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    username        VARCHAR(50)  NOT NULL COMMENT '用户名',
    email           VARCHAR(100) NOT NULL COMMENT '邮箱',
    hashed_password VARCHAR(255) NOT NULL COMMENT 'bcrypt 密码哈希',
    is_active       TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '是否启用',
    is_superuser    TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '是否超级管理员',
    last_login      DATETIME     NULL COMMENT '最后登录时间',
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_username (username),
    UNIQUE KEY uk_users_email (email)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '用户表';

-- -----------------------------------------------------------------------------
-- 2. 角色表 roles
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    code        VARCHAR(100) NOT NULL COMMENT '角色编码（唯一，内置角色为保留值）',
    name        VARCHAR(100) NOT NULL COMMENT '角色名称',
    description VARCHAR(200) NULL COMMENT '角色描述',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_roles_code (code)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '角色表';

-- -----------------------------------------------------------------------------
-- 3. 权限表 permissions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS permissions (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    code        VARCHAR(100) NOT NULL COMMENT '权限码 <模块>:<动作>',
    name        VARCHAR(100) NOT NULL COMMENT '权限名称',
    description VARCHAR(200) NULL COMMENT '权限描述',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_permissions_code (code)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '权限表';

-- -----------------------------------------------------------------------------
-- 4. 用户-角色关联表 user_roles
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_roles (
    user_id BIGINT NOT NULL COMMENT '用户ID',
    role_id BIGINT NOT NULL COMMENT '角色ID',
    PRIMARY KEY (user_id, role_id),
    KEY ix_user_roles_role_id (role_id),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '用户-角色关联表';

-- -----------------------------------------------------------------------------
-- 5. 角色-权限关联表 role_permissions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id       BIGINT NOT NULL COMMENT '角色ID',
    permission_id BIGINT NOT NULL COMMENT '权限ID',
    PRIMARY KEY (role_id, permission_id),
    KEY ix_role_permissions_permission_id (permission_id),
    CONSTRAINT fk_role_permissions_role       FOREIGN KEY (role_id)       REFERENCES roles (id)       ON DELETE CASCADE,
    CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '角色-权限关联表';

-- -----------------------------------------------------------------------------
-- 6. 模型供应商表 model_providers
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS model_providers (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    name        VARCHAR(100) NOT NULL COMMENT '供应商名称',
    type        VARCHAR(50)  NOT NULL COMMENT '类型: openai/anthropic/aliyun/azure/local/custom',
    status      VARCHAR(50)  NOT NULL DEFAULT 'disconnected' COMMENT '连接状态: connected/disconnected/error',
    endpoint    VARCHAR(500) NOT NULL COMMENT 'API 端点地址',
    api_key     TEXT         NULL COMMENT 'API 密钥（应加密存储）',
    description VARCHAR(500) NULL COMMENT '供应商描述',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_model_providers_status (status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '模型供应商表';

-- -----------------------------------------------------------------------------
-- 7. 大语言模型表 models
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS models (
    id             BIGINT        NOT NULL AUTO_INCREMENT COMMENT '主键',
    name           VARCHAR(100)  NOT NULL COMMENT '模型显示名称',
    model_id       VARCHAR(100)  NOT NULL COMMENT '模型标识符，如 gpt-4o',
    provider_id    BIGINT        NOT NULL COMMENT '所属供应商ID',
    capabilities   VARCHAR(500)  NULL COMMENT '能力标签，逗号分隔',
    context_length INT           NOT NULL DEFAULT 4096 COMMENT '上下文窗口大小',
    status         VARCHAR(50)   NOT NULL DEFAULT 'available' COMMENT '状态: available/unavailable/rate_limited',
    input_price    DECIMAL(10,6) NOT NULL DEFAULT 0 COMMENT '输入价格（每1K tokens）',
    output_price   DECIMAL(10,6) NOT NULL DEFAULT 0 COMMENT '输出价格（每1K tokens）',
    currency       VARCHAR(10)   NOT NULL DEFAULT 'USD' COMMENT '货币单位',
    is_default     TINYINT(1)    NOT NULL DEFAULT 0 COMMENT '是否为默认模型',
    description    TEXT          NULL COMMENT '模型描述',
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_models_model_id (model_id),
    KEY ix_models_provider_id (provider_id),
    KEY ix_models_status (status),
    CONSTRAINT fk_models_provider FOREIGN KEY (provider_id) REFERENCES model_providers (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '大语言模型表';

-- -----------------------------------------------------------------------------
-- 8. Prompt 模板表 prompts
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prompts (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    name        VARCHAR(200) NOT NULL COMMENT 'Prompt 名称',
    description VARCHAR(500) NULL COMMENT '描述',
    category    VARCHAR(50)  NOT NULL DEFAULT 'general' COMMENT '分类',
    tags        JSON         NULL COMMENT '标签列表，JSON 数组',
    content     TEXT         NOT NULL COMMENT 'Prompt 正文内容',
    variables   JSON         NULL COMMENT '变量定义，JSON 数组',
    version     VARCHAR(50)  NOT NULL DEFAULT 'v0.1' COMMENT '当前版本号',
    status      VARCHAR(50)  NOT NULL DEFAULT 'draft' COMMENT '状态: draft/published',
    created_by  VARCHAR(100) NULL COMMENT '创建者',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_prompts_category (category),
    KEY ix_prompts_status (status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = 'Prompt 模板表';

-- -----------------------------------------------------------------------------
-- 9. Prompt 版本表 prompt_versions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prompt_versions (
    id           BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    prompt_id    BIGINT       NOT NULL COMMENT '所属 Prompt ID',
    version      VARCHAR(50)  NOT NULL COMMENT '版本号',
    content      TEXT         NOT NULL COMMENT '该版本的内容快照',
    changelog    VARCHAR(500) NULL COMMENT '变更说明',
    is_current   TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '是否为当前版本',
    published_by VARCHAR(100) NULL COMMENT '发布者',
    published_at DATETIME     NULL COMMENT '发布时间',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_prompt_versions_prompt_id (prompt_id),
    CONSTRAINT fk_prompt_versions_prompt FOREIGN KEY (prompt_id) REFERENCES prompts (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = 'Prompt 版本表';

-- -----------------------------------------------------------------------------
-- 10. 知识库表 knowledge_bases
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS knowledge_bases (
    id                   BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    name                 VARCHAR(200) NOT NULL COMMENT '知识库名称',
    description          VARCHAR(500) NULL COMMENT '描述',
    status               VARCHAR(50)  NOT NULL DEFAULT 'empty' COMMENT '状态: ready/indexing/error/empty',
    document_count       INT          NOT NULL DEFAULT 0 COMMENT '文档数量',
    segment_count        INT          NOT NULL DEFAULT 0 COMMENT '分段数量',
    embedding_model      VARCHAR(100) NOT NULL DEFAULT 'text-embedding-ada-002' COMMENT '向量化模型',
    chunk_method         VARCHAR(20)  NOT NULL DEFAULT 'fixed' COMMENT '分段方式: fixed/sentence/paragraph',
    chunk_size           INT          NOT NULL DEFAULT 500 COMMENT '分段大小（tokens）',
    chunk_overlap        INT          NOT NULL DEFAULT 50 COMMENT '重叠大小（tokens）',
    retrieval_strategy   VARCHAR(20)  NOT NULL DEFAULT 'hybrid' COMMENT '检索策略: vector/fulltext/hybrid',
    top_k                INT          NOT NULL DEFAULT 5 COMMENT '返回结果数',
    similarity_threshold FLOAT        NOT NULL DEFAULT 0.7 COMMENT '相似度阈值',
    created_by           VARCHAR(100) NULL COMMENT '创建者',
    created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_knowledge_bases_status (status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '知识库表';

-- -----------------------------------------------------------------------------
-- 11. 知识库文档表 documents
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
    id                BIGINT        NOT NULL AUTO_INCREMENT COMMENT '主键',
    knowledge_base_id BIGINT        NOT NULL COMMENT '所属知识库ID',
    file_name         VARCHAR(500)  NOT NULL COMMENT '文件名',
    file_type         VARCHAR(50)   NOT NULL COMMENT '文件类型: pdf/docx/md/txt/html/csv',
    file_size         VARCHAR(50)   NULL COMMENT '文件大小（展示用字符串）',
    minio_path        VARCHAR(1000) NULL COMMENT 'MinIO 存储路径',
    status            VARCHAR(50)   NOT NULL DEFAULT 'pending' COMMENT '处理状态: pending/processing/completed/failed',
    segment_count     INT           NOT NULL DEFAULT 0 COMMENT '分段数量',
    word_count        INT           NOT NULL DEFAULT 0 COMMENT '字数',
    error_message     TEXT          NULL COMMENT '错误信息',
    uploaded_by       VARCHAR(100)  NULL COMMENT '上传者',
    processed_at      DATETIME      NULL COMMENT '处理完成时间',
    created_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_documents_kb_id (knowledge_base_id),
    KEY ix_documents_status (status),
    CONSTRAINT fk_documents_kb FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '知识库文档表';

-- -----------------------------------------------------------------------------
-- 12. 文档分段表 segments
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS segments (
    id                BIGINT   NOT NULL AUTO_INCREMENT COMMENT '主键',
    knowledge_base_id BIGINT   NOT NULL COMMENT '所属知识库ID（冗余，便于按库检索）',
    document_id       BIGINT   NOT NULL COMMENT '所属文档ID',
    position          INT      NOT NULL COMMENT '在文档中的位置序号',
    content           MEDIUMTEXT NOT NULL COMMENT '分段内容',
    word_count        INT      NOT NULL DEFAULT 0 COMMENT '字数',
    token_count       INT      NOT NULL DEFAULT 0 COMMENT 'Token 数',
    hit_count         INT      NOT NULL DEFAULT 0 COMMENT '检索命中次数',
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_segments_kb_id (knowledge_base_id),
    KEY ix_segments_document_position (document_id, position),
    CONSTRAINT fk_segments_kb       FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases (id) ON DELETE CASCADE,
    CONSTRAINT fk_segments_document FOREIGN KEY (document_id)       REFERENCES documents (id)       ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '文档分段表';

-- -----------------------------------------------------------------------------
-- 13. 工具表 tools
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tools (
    id                  BIGINT        NOT NULL AUTO_INCREMENT COMMENT '主键',
    name                VARCHAR(200)  NOT NULL COMMENT '工具名称',
    description         TEXT          NULL COMMENT '工具描述',
    type                VARCHAR(50)   NOT NULL COMMENT '类型: builtin/http_api/custom_function',
    status              VARCHAR(50)   NOT NULL DEFAULT 'disabled' COMMENT '状态: enabled/disabled/error',
    config              JSON          NULL COMMENT '工具配置（因类型而异）',
    function_definition JSON          NULL COMMENT 'Function Calling 定义（OpenAI 格式）',
    call_count_7d       INT           NOT NULL DEFAULT 0 COMMENT '近7天调用次数',
    success_rate        DECIMAL(5,2)  NOT NULL DEFAULT 0 COMMENT '成功率 %',
    avg_latency         INT           NOT NULL DEFAULT 0 COMMENT '平均延迟 ms',
    created_by          VARCHAR(100)  NULL COMMENT '创建者',
    created_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_tools_name (name),
    KEY ix_tools_status (status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = '工具表';

-- -----------------------------------------------------------------------------
-- 14. Agent 表 agents
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agents (
    id            BIGINT        NOT NULL AUTO_INCREMENT COMMENT '主键',
    name          VARCHAR(200)  NOT NULL COMMENT 'Agent 名称',
    description   TEXT          NULL COMMENT '描述',
    type          VARCHAR(50)   NOT NULL COMMENT '类型: conversation/tool/analysis/creative/workflow',
    status        VARCHAR(50)   NOT NULL DEFAULT 'draft' COMMENT '状态: active/inactive/error/draft',
    model_id      BIGINT        NULL COMMENT '关联的模型ID',
    config        JSON          NULL COMMENT 'Agent 完整配置',
    success_rate  DECIMAL(5,2)  NOT NULL DEFAULT 0 COMMENT '成功率 %',
    call_count_7d INT           NOT NULL DEFAULT 0 COMMENT '近7天调用次数',
    version       VARCHAR(50)   NOT NULL DEFAULT 'v0.1' COMMENT '当前版本号',
    created_by    VARCHAR(100)  NULL COMMENT '创建者',
    created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_agents_model_id (model_id),
    KEY ix_agents_status (status),
    CONSTRAINT fk_agents_model FOREIGN KEY (model_id) REFERENCES models (id) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = 'Agent 表';

-- -----------------------------------------------------------------------------
-- 15. Agent 版本表 agent_versions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agent_versions (
    id           BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    agent_id     BIGINT       NOT NULL COMMENT '所属 Agent ID',
    version      VARCHAR(50)  NOT NULL COMMENT '版本号',
    config       JSON         NULL COMMENT '该版本的配置快照',
    changelog    VARCHAR(500) NULL COMMENT '变更说明',
    is_current   TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '是否为当前版本',
    published_by VARCHAR(100) NULL COMMENT '发布者',
    published_at DATETIME     NULL COMMENT '发布时间',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY ix_agent_versions_agent_id (agent_id),
    CONSTRAINT fk_agent_versions_agent FOREIGN KEY (agent_id) REFERENCES agents (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT = 'Agent 版本表';

-- =============================================================================
-- 脚本结束：共 15 张表
-- =============================================================================
