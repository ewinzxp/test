-- =============================================================================
-- 辰光 Agent 平台 — 初始化数据脚本（MySQL / 生产版本）
-- -----------------------------------------------------------------------------
-- 前置条件：已执行 script_mysql.sql 建库建表
-- 执行方式：mysql -u root -p chenguang < init_data_mysql.sql
-- 幂等性：全部使用 INSERT IGNORE，可重复执行（主键 / 唯一键冲突时跳过）
-- 内容：
--   一、RBAC 基础数据：65 条内置权限、3 个内置角色、3 个演示账号及关联
--   二、业务演示数据：5 供应商 / 10 模型 / 4 Prompt / 3 知识库 /
--       4 文档 / 8 分段 / 4 工具 / 4 Agent 及版本
-- 演示账号（密码均为 123456）：
--   admin    / 123456  超管 + admin 角色
--   operator / 123456  operator 角色（23 条权限）
--   viewer   / 123456  viewer 角色（18 条权限）
-- 注意：生产上线时应删除演示账号与演示业务数据
-- =============================================================================

SET NAMES utf8mb4;

START TRANSACTION;

-- =============================================================================
-- 一、RBAC 基础数据
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1.1 内置权限（65 条 = 56 个动作码 + 9 个模块通配码）
--     码格式：<模块>:<动作>；模块白名单 9 个
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO permissions (id, code, name, description) VALUES
( 1, 'user:list',           '查看用户',            NULL),
( 2, 'user:read',           '查看用户详情',        NULL),
( 3, 'user:create',         '创建用户',            NULL),
( 4, 'user:update',         '修改用户',            '承接接口暂缺，见 PRD 7.4'),
( 5, 'user:delete',         '删除用户',            NULL),
( 6, 'user:assign',         '分配用户角色',        NULL),
( 7, 'user:*',              '用户模块全部权限',    NULL),
( 8, 'role:list',           '查看角色',            NULL),
( 9, 'role:read',           '查看角色详情',        NULL),
(10, 'role:create',         '创建角色',            NULL),
(11, 'role:update',         '修改角色',            NULL),
(12, 'role:delete',         '删除角色',            NULL),
(13, 'role:assign',         '分配角色权限',        NULL),
(14, 'role:*',              '角色模块全部权限',    NULL),
(15, 'permission:list',     '查看权限',            NULL),
(16, 'permission:read',     '查看权限详情',        NULL),
(17, 'permission:create',   '创建权限',            NULL),
(18, 'permission:update',   '修改权限',            NULL),
(19, 'permission:delete',   '删除权限',            NULL),
(20, 'permission:*',        '权限模块全部权限',    NULL),
(21, 'provider:list',       '查看供应商',          NULL),
(22, 'provider:read',       '查看供应商详情',      NULL),
(23, 'provider:create',     '创建供应商',          NULL),
(24, 'provider:update',     '修改供应商',          NULL),
(25, 'provider:delete',     '删除供应商',          NULL),
(26, 'provider:test',       '测试供应商连接',      NULL),
(27, 'provider:*',          '供应商模块全部权限',  NULL),
(28, 'model:list',          '查看模型',            NULL),
(29, 'model:read',          '查看模型详情',        NULL),
(30, 'model:create',        '创建模型',            NULL),
(31, 'model:update',        '修改模型',            NULL),
(32, 'model:delete',        '删除模型',            NULL),
(33, 'model:*',             '模型模块全部权限',    NULL),
(34, 'prompt:list',         '查看 Prompt',         NULL),
(35, 'prompt:read',         '查看 Prompt 详情',    NULL),
(36, 'prompt:create',       '创建 Prompt',         NULL),
(37, 'prompt:update',       '修改 Prompt',         NULL),
(38, 'prompt:delete',       '删除 Prompt',         NULL),
(39, 'prompt:publish',      '发布/回滚 Prompt',    NULL),
(40, 'prompt:*',            'Prompt 模块全部权限', NULL),
(41, 'knowledge:list',      '查看知识库',          NULL),
(42, 'knowledge:read',      '查看知识库详情',      NULL),
(43, 'knowledge:create',    '创建知识库',          NULL),
(44, 'knowledge:update',    '修改知识库',          NULL),
(45, 'knowledge:delete',    '删除知识库',          NULL),
(46, 'knowledge:upload',    '上传/删除/重试文档',  NULL),
(47, 'knowledge:segment',   '编辑/删除分段',       NULL),
(48, 'knowledge:retrieval', '知识库检索测试',      NULL),
(49, 'knowledge:*',         '知识库模块全部权限',  NULL),
(50, 'tool:list',           '查看工具',            NULL),
(51, 'tool:read',           '查看工具详情',        NULL),
(52, 'tool:create',         '创建工具',            NULL),
(53, 'tool:update',         '修改工具',            NULL),
(54, 'tool:delete',         '删除工具',            NULL),
(55, 'tool:test',           '测试工具',            NULL),
(56, 'tool:enable',         '启用/禁用工具',       NULL),
(57, 'tool:*',              '工具模块全部权限',    NULL),
(58, 'agent:list',          '查看 Agent',          NULL),
(59, 'agent:read',          '查看 Agent 详情',     NULL),
(60, 'agent:create',        '创建 Agent',          NULL),
(61, 'agent:update',        '修改 Agent',          NULL),
(62, 'agent:delete',        '删除 Agent',          NULL),
(63, 'agent:publish',       '发布/回滚 Agent',     NULL),
(64, 'agent:run',           '启动/停止 Agent',     NULL),
(65, 'agent:*',             'Agent 模块全部权限',  NULL);

-- -----------------------------------------------------------------------------
-- 1.2 内置角色（3 个，code 为系统保留值，不可删除、不可修改 code）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO roles (id, code, name, description) VALUES
(1, 'admin',    '管理员',   '系统管理员，拥有全部 65 项权限；权限集合锁定'),
(2, 'operator', '运营人员', '业务读写，系统管理只读；共 23 项权限'),
(3, 'viewer',   '只读用户', '9 个模块的列表与详情只读；共 18 项权限');

-- -----------------------------------------------------------------------------
-- 1.3 admin 角色：全部 65 条权限（集合锁定，运行时不可增删）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT 1, id FROM permissions WHERE code IN (
  'user:list','user:read','user:create','user:update','user:delete','user:assign','user:*',
  'role:list','role:read','role:create','role:update','role:delete','role:assign','role:*',
  'permission:list','permission:read','permission:create','permission:update','permission:delete','permission:*',
  'provider:list','provider:read','provider:create','provider:update','provider:delete','provider:test','provider:*',
  'model:list','model:read','model:create','model:update','model:delete','model:*',
  'prompt:list','prompt:read','prompt:create','prompt:update','prompt:delete','prompt:publish','prompt:*',
  'knowledge:list','knowledge:read','knowledge:create','knowledge:update','knowledge:delete',
  'knowledge:upload','knowledge:segment','knowledge:retrieval','knowledge:*',
  'tool:list','tool:read','tool:create','tool:update','tool:delete','tool:test','tool:enable','tool:*',
  'agent:list','agent:read','agent:create','agent:update','agent:delete','agent:publish','agent:run','agent:*'
);

-- -----------------------------------------------------------------------------
-- 1.4 operator 角色：23 条权限
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT 2, id FROM permissions WHERE code IN (
  'user:list','role:list','permission:list',
  'agent:list','agent:read','agent:run','agent:publish',
  'model:list','model:read',
  'prompt:list','prompt:read','prompt:create','prompt:update',
  'knowledge:list','knowledge:read','knowledge:create','knowledge:update',
  'knowledge:upload','knowledge:segment','knowledge:retrieval',
  'tool:list','tool:read','tool:test'
);

-- -----------------------------------------------------------------------------
-- 1.5 viewer 角色：18 条权限（9 个模块各 list + read）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT 3, id FROM permissions WHERE code IN (
  'user:list','user:read',
  'role:list','role:read',
  'permission:list','permission:read',
  'provider:list','provider:read',
  'model:list','model:read',
  'prompt:list','prompt:read',
  'knowledge:list','knowledge:read',
  'tool:list','tool:read',
  'agent:list','agent:read'
);

-- -----------------------------------------------------------------------------
-- 1.6 演示账号（bcrypt 哈希对应明文 123456）
--     admin 为超管（is_superuser=1），同时持有 admin 角色
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO users (id, username, email, hashed_password, is_active, is_superuser) VALUES
(1, 'admin',    'admin@example.com',    '$2b$12$Oki9jEeZWNdElPHidflu0edNa6yeGFHla4525QCsUYudo0BjN7x3G', 1, 1),
(2, 'operator', 'operator@example.com', '$2b$12$Oki9jEeZWNdElPHidflu0edNa6yeGFHla4525QCsUYudo0BjN7x3G', 1, 0),
(3, 'viewer',   'viewer@example.com',   '$2b$12$Oki9jEeZWNdElPHidflu0edNa6yeGFHla4525QCsUYudo0BjN7x3G', 1, 0);

INSERT IGNORE INTO user_roles (user_id, role_id) VALUES
(1, 1),
(2, 2),
(3, 3);

-- =============================================================================
-- 二、业务演示数据
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 2.1 模型供应商（5 个）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO model_providers (id, name, type, status, endpoint, api_key, description) VALUES
(1, 'OpenAI',         'openai',    'connected', 'https://api.openai.com/v1',                              'sk-demo-openai-key',  'OpenAI 官方 API，支持 GPT-4o 等模型'),
(2, 'Anthropic',      'anthropic', 'connected', 'https://api.anthropic.com',                              'sk-ant-demo-key',     'Anthropic Claude 系列模型'),
(3, '阿里云通义千问', 'aliyun',    'connected', 'https://dashscope.aliyuncs.com/compatible-mode/v1',      'sk-demo-aliyun-key',  '阿里云通义千问大模型服务'),
(4, '智谱AI',         'custom',    'connected', 'https://open.bigmodel.cn/api/paas/v4',                   'sk-demo-zhipu-key',   '智谱 AI GLM 系列模型'),
(5, 'DeepSeek',       'custom',    'connected', 'https://api.deepseek.com',                               'sk-demo-deepseek-key','深度求索 DeepSeek 大模型');

-- -----------------------------------------------------------------------------
-- 2.2 大语言模型（10 个）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO models
    (id, name, model_id, provider_id, capabilities, context_length, status,
     input_price, output_price, currency, is_default, description) VALUES
( 1, 'GPT-4o',             'gpt-4o',                         1, 'function_call,vision,streaming', 128000, 'available', 5.000000, 15.000000, 'USD', 1, 'OpenAI 旗舰多模态模型，支持视觉与工具调用'),
( 2, 'GPT-4o Mini',        'gpt-4o-mini',                    1, 'function_call,streaming',        128000, 'available', 0.150000,  0.600000, 'USD', 0, '轻量高效，适合日常对话与简单任务'),
( 3, 'Claude 3.5 Sonnet',  'claude-3-5-sonnet-20241022',     2, 'function_call,streaming',        200000, 'available', 3.000000, 15.000000, 'USD', 0, 'Anthropic 新一代主力模型，长上下文表现优秀'),
( 4, 'Claude 3.5 Haiku',   'claude-3-5-haiku-20241022',      2, 'streaming',                      200000, 'available', 0.800000,  4.000000, 'USD', 0, 'Anthropic 轻量快速模型'),
( 5, '通义千问 Qwen-Max',  'qwen-max',                       3, 'function_call,streaming',         32000, 'available', 0.800000,  2.000000, 'USD', 0, '阿里云旗舰推理模型'),
( 6, '通义千问 Qwen-Plus', 'qwen-plus',                      3, 'function_call,streaming',        128000, 'available', 0.280000,  0.920000, 'USD', 0, '通义千问高性价比模型'),
( 7, '智谱 GLM-4',         'glm-4',                          4, 'function_call,streaming',        128000, 'available', 1.000000,  1.000000, 'USD', 0, '智谱 AI 通用大模型'),
( 8, '智谱 GLM-4-Flash',   'glm-4-flash',                    4, 'streaming',                      128000, 'available', 0.050000,  0.050000, 'USD', 0, '智谱免费轻量模型'),
( 9, 'DeepSeek Chat',      'deepseek-chat',                  5, 'function_call,streaming',         64000, 'available', 0.050000,  0.280000, 'USD', 0, 'DeepSeek 通用对话模型'),
(10, 'DeepSeek Coder',     'deepseek-coder',                 5, 'function_call,streaming',        128000, 'available', 0.140000,  0.280000, 'USD', 0, 'DeepSeek 代码生成专用模型');

-- -----------------------------------------------------------------------------
-- 2.3 Prompt 模板（4 个）与初始版本（4 条）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO prompts
    (id, name, description, category, tags, content, variables, version, status, created_by) VALUES
(1, '智能客服助手', '通用智能客服系统提示词', 'customer_service',
 '["客服", "问答", "通用"]',
 '你是一位专业、耐心的智能客服助手。
请遵循以下原则：
1. 始终使用礼貌、友好的语气回复用户。
2. 当不确定答案时，诚实告知并建议联系人工客服。
3. 优先使用知识库中的信息回答，不要编造事实。
4. 回复简洁明了，避免长篇大论。

用户问题：{{question}}',
 '[{"name": "question", "description": "用户提出的问题", "type": "string"}]',
 'v1.0', 'published', 'admin'),
(2, '代码审查专家', '对代码进行专业审查并给出改进建议', 'development',
 '["代码", "审查", "开发"]',
 '你是一位资深代码审查专家。请对以下代码进行审查：

代码：
```{{language}}
{{code}}
```

请从以下维度分析：
1. 正确性：是否存在逻辑错误或边界问题
2. 性能：是否有可优化的空间
3. 安全性：是否存在潜在安全隐患
4. 可读性：命名、结构是否清晰
5. 给出具体改进建议',
 '[{"name": "language", "description": "编程语言", "type": "string"}, {"name": "code", "description": "待审查的代码", "type": "text"}]',
 'v1.0', 'published', 'admin'),
(3, '文案润色助手', '润色和优化中文文案', 'writing',
 '["文案", "润色", "中文"]',
 '你是一位资深中文文案编辑。请对以下文案进行润色优化：

原文：
{{text}}

要求：
- 保持原意不变
- 语言更流畅、专业
- 突出核心卖点
- 控制在 {{max_length}} 字以内',
 '[{"name": "text", "description": "原始文案", "type": "text"}, {"name": "max_length", "description": "最大字数", "type": "number"}]',
 'v1.0', 'published', 'admin'),
(4, '多语言翻译', '将文本翻译为指定语言', 'translation',
 '["翻译", "多语言"]',
 '你是一位专业翻译。请将以下文本翻译为 {{target_language}}。
要求：
- 准确传达原意
- 符合目标语言表达习惯
- 保留专业术语

原文：
{{text}}',
 '[{"name": "target_language", "description": "目标语言", "type": "string"}, {"name": "text", "description": "待翻译文本", "type": "text"}]',
 'v1.0', 'draft', 'admin');

INSERT IGNORE INTO prompt_versions
    (id, prompt_id, version, content, changelog, is_current, published_by, published_at)
SELECT id, id, 'v1.0', content, '初始版本', 1, 'admin', '2026-12-02 10:00:00'
FROM prompts WHERE id BETWEEN 1 AND 4;

-- -----------------------------------------------------------------------------
-- 2.4 知识库（3 个）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO knowledge_bases
    (id, name, description, status, document_count, segment_count, embedding_model,
     chunk_method, chunk_size, chunk_overlap, retrieval_strategy, top_k,
     similarity_threshold, created_by) VALUES
(1, '产品帮助中心', '产品使用文档、常见问题与操作指南', 'ready',    2, 4, 'text-embedding-ada-002',
 'paragraph', 500, 50, 'hybrid', 5, 0.70, 'admin'),
(2, '公司规章制度', '公司内部制度、考勤、报销等规范文档', 'ready',   1, 2, 'text-embedding-ada-002',
 'fixed',     500, 50, 'vector', 3, 0.75, 'admin'),
(3, '技术知识库',   '研发团队技术文档、架构设计与最佳实践', 'indexing', 1, 2, 'text-embedding-ada-002',
 'sentence',  300, 30, 'hybrid', 5, 0.70, 'admin');

-- -----------------------------------------------------------------------------
-- 2.5 知识库文档（4 个）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO documents
    (id, knowledge_base_id, file_name, file_type, file_size, minio_path, status,
     segment_count, word_count, uploaded_by, processed_at) VALUES
(1, 1, '快速入门指南.md',   'md',  '4.2 KB', '1/快速入门指南.md',   'completed', 2, 320, 'admin', '2026-12-02 10:00:00'),
(2, 1, '常见问题FAQ.md',    'md',  '2.8 KB', '1/常见问题FAQ.md',    'completed', 2, 280, 'admin', '2026-12-02 10:00:00'),
(3, 2, '员工考勤制度.pdf',  'pdf', '156 KB', '2/员工考勤制度.pdf',  'completed', 2, 410, 'admin', '2026-12-02 10:00:00'),
(4, 3, '后端架构设计.md',   'md',  '6.5 KB', '3/后端架构设计.md',   'completed', 2, 580, 'admin', '2026-12-02 10:00:00');

-- -----------------------------------------------------------------------------
-- 2.6 文档分段（8 条）；字数为字符长度，Token 数按 2 字符 ≈ 1 Token 估算
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO segments
    (id, knowledge_base_id, document_id, position, content, word_count, token_count, hit_count) VALUES
(1, 1, 1, 1,
 '辰光Agent平台是一个一站式 AI Agent 管理平台，支持模型管理、Prompt 编排、知识库 RAG、工具调用和 Agent 版本发布。登录后，管理员可在左侧导航栏进入各模块。',
 CHAR_LENGTH('辰光Agent平台是一个一站式 AI Agent 管理平台，支持模型管理、Prompt 编排、知识库 RAG、工具调用和 Agent 版本发布。登录后，管理员可在左侧导航栏进入各模块。'),
 FLOOR(CHAR_LENGTH('辰光Agent平台是一个一站式 AI Agent 管理平台，支持模型管理、Prompt 编排、知识库 RAG、工具调用和 Agent 版本发布。登录后，管理员可在左侧导航栏进入各模块。') / 2),
 7),
(2, 1, 1, 2,
 '快速创建第一个 Agent：进入「Agent 管理」点击「新建」，填写名称、选择绑定模型和知识库，配置系统提示词后保存即可。发布版本后可在对话测试中体验效果。',
 CHAR_LENGTH('快速创建第一个 Agent：进入「Agent 管理」点击「新建」，填写名称、选择绑定模型和知识库，配置系统提示词后保存即可。发布版本后可在对话测试中体验效果。'),
 FLOOR(CHAR_LENGTH('快速创建第一个 Agent：进入「Agent 管理」点击「新建」，填写名称、选择绑定模型和知识库，配置系统提示词后保存即可。发布版本后可在对话测试中体验效果。') / 2),
 4),
(3, 1, 2, 1,
 '如何重置密码？管理员可在「用户管理」中对指定用户执行重置密码操作，重置后密码为 123456，建议用户首次登录后修改。',
 CHAR_LENGTH('如何重置密码？管理员可在「用户管理」中对指定用户执行重置密码操作，重置后密码为 123456，建议用户首次登录后修改。'),
 FLOOR(CHAR_LENGTH('如何重置密码？管理员可在「用户管理」中对指定用户执行重置密码操作，重置后密码为 123456，建议用户首次登录后修改。') / 2),
 7),
(4, 1, 2, 2,
 '知识库支持哪些文件格式？目前支持 TXT、Markdown、PDF、DOCX、HTML、CSV 六种格式，单个文件建议不超过 10MB。',
 CHAR_LENGTH('知识库支持哪些文件格式？目前支持 TXT、Markdown、PDF、DOCX、HTML、CSV 六种格式，单个文件建议不超过 10MB。'),
 FLOOR(CHAR_LENGTH('知识库支持哪些文件格式？目前支持 TXT、Markdown、PDF、DOCX、HTML、CSV 六种格式，单个文件建议不超过 10MB。') / 2),
 4),
(5, 2, 3, 1,
 '公司实行标准工时制，工作日为周一至周五，上午 9:00 至下午 18:00，午休 12:00-13:30。迟到 30 分钟以内扣半天年假，超过 30 分钟计旷工半天。',
 CHAR_LENGTH('公司实行标准工时制，工作日为周一至周五，上午 9:00 至下午 18:00，午休 12:00-13:30。迟到 30 分钟以内扣半天年假，超过 30 分钟计旷工半天。'),
 FLOOR(CHAR_LENGTH('公司实行标准工时制，工作日为周一至周五，上午 9:00 至下午 18:00，午休 12:00-13:30。迟到 30 分钟以内扣半天年假，超过 30 分钟计旷工半天。') / 2),
 7),
(6, 2, 3, 2,
 '报销流程：员工在 OA 系统提交报销单，附发票原件照片，经部门主管审批后转交财务复核，一般 5 个工作日内到账。单次报销超过 5000 元需总监加签。',
 CHAR_LENGTH('报销流程：员工在 OA 系统提交报销单，附发票原件照片，经部门主管审批后转交财务复核，一般 5 个工作日内到账。单次报销超过 5000 元需总监加签。'),
 FLOOR(CHAR_LENGTH('报销流程：员工在 OA 系统提交报销单，附发票原件照片，经部门主管审批后转交财务复核，一般 5 个工作日内到账。单次报销超过 5000 元需总监加签。') / 2),
 4),
(7, 3, 4, 1,
 '后端采用 FastAPI + SQLAlchemy 2.0 异步架构，按模块划分 model/schema/repository/service/api 五层结构。数据库支持 MySQL 8.4，缓存使用 Redis，对象存储使用 MinIO。',
 CHAR_LENGTH('后端采用 FastAPI + SQLAlchemy 2.0 异步架构，按模块划分 model/schema/repository/service/api 五层结构。数据库支持 MySQL 8.4，缓存使用 Redis，对象存储使用 MinIO。'),
 FLOOR(CHAR_LENGTH('后端采用 FastAPI + SQLAlchemy 2.0 异步架构，按模块划分 model/schema/repository/service/api 五层结构。数据库支持 MySQL 8.4，缓存使用 Redis，对象存储使用 MinIO。') / 2),
 7),
(8, 3, 4, 2,
 '认证采用 JWT Bearer Token，登录态与验证码存储于 Redis。接口统一返回 ResponseSchema 结构 {code, message, data}，业务异常通过 BizException 抛出。',
 CHAR_LENGTH('认证采用 JWT Bearer Token，登录态与验证码存储于 Redis。接口统一返回 ResponseSchema 结构 {code, message, data}，业务异常通过 BizException 抛出。'),
 FLOOR(CHAR_LENGTH('认证采用 JWT Bearer Token，登录态与验证码存储于 Redis。接口统一返回 ResponseSchema 结构 {code, message, data}，业务异常通过 BizException 抛出。') / 2),
 4);

-- -----------------------------------------------------------------------------
-- 2.7 工具（4 个）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO tools
    (id, name, description, type, status, config, function_definition,
     call_count_7d, success_rate, avg_latency, created_by) VALUES
(1, '天气查询', '查询指定城市的实时天气信息', 'http_api', 'enabled',
 '{"method": "GET", "url": "https://api.weather.example.com/current", "headers": {"X-API-Key": "demo-key"}}',
 '{"name": "get_weather", "description": "查询指定城市的天气", "parameters": {"type": "object", "properties": {"city": {"type": "string", "description": "城市名称，如 北京"}}, "required": ["city"]}}',
 128, 98.50, 230, 'admin'),
(2, '网络搜索', '调用搜索引擎获取最新信息', 'http_api', 'enabled',
 '{"method": "POST", "url": "https://api.search.example.com/v1/search"}',
 '{"name": "web_search", "description": "搜索互联网信息", "parameters": {"type": "object", "properties": {"query": {"type": "string", "description": "搜索关键词"}, "num": {"type": "integer", "description": "返回结果数", "default": 5}}, "required": ["query"]}}',
 356, 95.20, 480, 'admin'),
(3, '计算器', '执行数学表达式计算', 'builtin', 'enabled',
 '{"precision": 10}',
 '{"name": "calculator", "description": "计算数学表达式", "parameters": {"type": "object", "properties": {"expression": {"type": "string", "description": "数学表达式，如 2+3*4"}}, "required": ["expression"]}}',
 89, 99.80, 12, 'admin'),
(4, '代码执行器', '在沙箱环境中执行 Python 代码并返回结果', 'builtin', 'disabled',
 '{"timeout": 30, "memory_limit": "512M"}',
 '{"name": "run_code", "description": "执行 Python 代码", "parameters": {"type": "object", "properties": {"code": {"type": "string", "description": "Python 代码"}}, "required": ["code"]}}',
 0, 0.00, 0, 'admin');

-- -----------------------------------------------------------------------------
-- 2.8 Agent（4 个）与当前版本（4 条）
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO agents
    (id, name, description, type, status, model_id, config,
     success_rate, call_count_7d, version, created_by) VALUES
(1, '智能客服助手', '基于知识库的智能客服，回答产品使用问题', 'conversation', 'active', 1,
 '{"system_prompt": "你是辰光Agent平台的智能客服助手，请基于知识库回答用户问题。", "temperature": 0.7, "max_tokens": 2048, "knowledge_base": "产品帮助中心"}',
 96.80, 1240, 'v1.2', 'admin'),
(2, '代码审查助手', '自动审查代码质量并给出改进建议', 'analysis', 'active', 9,
 '{"system_prompt": "你是资深代码审查专家，从正确性、性能、安全、可读性维度审查代码。", "temperature": 0.3, "max_tokens": 4096}',
 92.30, 568, 'v1.0', 'admin'),
(3, '营销文案生成器', '根据产品信息生成营销推广文案', 'creative', 'active', 6,
 '{"system_prompt": "你是资深营销文案编辑，擅长撰写吸引人的产品推广文案。", "temperature": 0.9, "max_tokens": 1500}',
 88.50, 320, 'v1.1', 'admin'),
(4, '数据分析助手', '帮助分析数据并生成可视化报告建议', 'analysis', 'draft', 3,
 '{"system_prompt": "你是数据分析专家，能够解读数据并给出业务洞察。", "temperature": 0.5, "max_tokens": 3000}',
 0.00, 0, 'v0.1', 'admin');

INSERT IGNORE INTO agent_versions
    (id, agent_id, version, config, changelog, is_current, published_by, published_at)
SELECT id, id, version, config, '初始发布版本', 1, 'admin', '2026-12-02 10:00:00'
FROM agents WHERE id BETWEEN 1 AND 4;

COMMIT;

-- =============================================================================
-- 初始化完成。数据量核对：
--   permissions 65 / roles 3 / users 3 / role_permissions 106
--   model_providers 5 / models 10 / prompts 4 / prompt_versions 4
--   knowledge_bases 3 / documents 4 / segments 8 / tools 4
--   agents 4 / agent_versions 4
-- =============================================================================
