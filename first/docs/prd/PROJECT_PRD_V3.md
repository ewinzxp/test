# 辰光 Agent 平台 — 产品需求文档 V3（完整版）

| 项目 | 内容 |
|---|---|
| 文档版本 | V3.0 |
| 状态 | 已批准（2026-12-02） |
| 编写日期 | 2026-12-02 |
| 合并来源 | `docs/PROJECT_SPEC.md`（V1 功能基线）+ `docs/prd/PROJECT_PRD_V2.md`（V2.1，RBAC 需求，已批准） |
| 文档定位 | 整合后的**唯一产品需求基线**，替代 V1 与 V2 单独阅读 |
| 本期主题 | RBAC 授权体系落地 |

---

## 0. 修订记录与合并说明

### 0.1 修订记录

| 日期 | 版本 | 说明 |
|---|---|---|
| 2026-12-02 | V3.0 | 合并 V1（系统说明书）与 V2.1（RBAC 需求），并按代码现状修正 V1 中的过期描述 |

### 0.2 合并原则

1. **V2 的 RBAC 需求原文保留**（已批准），仅调整章节编号与上下文衔接。
2. **V1 的架构说明整体保留**，作为系统现状背景。
3. **与代码不符的 V1 描述以代码为准修正**，并在下表中列出，避免读者误信旧文档。

### 0.3 对 V1 的修正清单

| V1 原文 | 实际情况（已核对代码） | V3 处理 |
|---|---|---|
| 数据库：MySQL | `src/core/config.py` 的 `DATABASE_URL` 硬编码为 SQLite（`sqlite+aiosqlite:///./chenguang.db`）；MySQL 仅在可选 Docker 环境中使用 | 改为「本地 SQLite / 可选 Docker MySQL」 |
| 缓存：Redis | 本地默认 fakeredis（内存实现，接口与 Redis 一致）；Docker 可选真实 Redis | 同上说明 |
| 「后端 Agent/模型/Prompt/知识库/工具模块 ❌ 待实现」 | 11 个模块均已在 `src/main.py` 注册路由，含完整 CRUD 与知识库文件上传 | 改为「基础 CRUD 与核心接口已实现」 |
| 「前端对接真实后端 API ❌ 待实现」 | `app/.env.local` 已设 `VITE_USE_MOCK=false`，认证、系统管理、业务模块页面均已对接 | 改为「已对接，剩表单校验与图表」 |
| 用户模块「CRUD」 | 缺少 `PUT /users/{id}`（修改用户） | 标注为接口缺口 |

---

## 1. 产品概述

### 1.1 产品定位

辰光 Agent 平台是一个**企业级 AI Agent 管理平台**，提供 Agent 全生命周期管理、知识库（RAG）管理、Prompt 工程、模型管理、工具编排、对话日志分析等能力。

平台同时承担「多用户使用权隔离」的职责：不同角色的人只应看到、只应操作自己被授权的功能。这一点在 V2 之前只停留在数据结构层面，本期（RBAC）将其补齐。

### 1.2 目标用户

| 用户 | 典型诉求 |
|---|---|
| 平台管理员 | 管理账号与角色、分配权限、维护模型供应商与系统配置 |
| 运营人员 | 日常创建和维护 Agent / Prompt / 知识库，不接触系统管理 |
| 只读用户 | 查看数据与演示效果，不做修改 |
| 开发者（本项目语境） | 依据本文档理解架构、扩展模块、通过课程验收 |

### 1.3 当前阶段

| 层 | 模块 | 状态 |
|---|---|---|
| 后端 | 认证、验证码、用户、角色、权限 | ✅ 已实现（CRUD + 角色/权限分配）；缺用户修改接口，缺权限校验 |
| 后端 | 模型供应商、模型、Prompt、知识库、工具、Agent | ✅ 基础 CRUD 与核心接口已实现（含知识库 MinIO 上传、版本回滚） |
| 后端 | 对话日志、数据统计、系统扩展（API Key / 审计 / 告警 / 系统设置） | ❌ 未实现 |
| 前端 | 全部页面 UI + Mock 数据 | ✅ 已实现 |
| 前端 | 对接真实后端 API | ✅ 认证、系统管理、业务模块页面已对接；表单校验、图表未做 |
| 安全 | RBAC 授权判定 | ❌ **本期需求**，见第 6.4 节 |

---

## 2. 系统架构

### 2.1 总体架构

```
┌─────────────────────────┐        HTTP/JSON         ┌──────────────────────────┐
│  前端 React 19 + TS     │  ──────────────────────> │  后端 FastAPI (异步)      │
│  Vite / React Router 7  │  Authorization: Bearer   │  /api/v1/*               │
│  Shadcn UI / Tailwind 4 │  < JWT >                 │  api → service → repo    │
└─────────────────────────┘                          └───────────┬──────────────┘
                                                                 │ SQLAlchemy 2.0 async
                                        ┌────────────────────────┼─────────────────────┐
                                        ▼                        ▼                     ▼
                                  SQLite(本地)            Redis / fakeredis        MinIO
                                  MySQL(可选Docker)       （验证码等）              （知识库文件）
```

### 2.2 技术栈

| 层 | 技术 | 版本/说明 |
|---|---|---|
| 后端框架 | FastAPI | Python 3.13，异步 |
| ORM | SQLAlchemy 2.0（async） | 类型化 Mapped 写法 |
| 迁移 | Alembic | 异步 env，复用 settings.DATABASE_URL |
| 配置 | pydantic-settings | `.env` + `lru_cache` 单例 |
| 数据库 | SQLite（本地默认）/ MySQL（Docker 可选） | 见 2.3 |
| 缓存 | fakeredis（本地默认）/ Redis（Docker 可选） | 验证码存储 |
| 对象存储 | MinIO | 知识库文档 |
| 认证 | JWT（HS256，30 分钟）+ bcrypt + 图形验证码 | |
| 前端 | React 19 + TypeScript 5.9 + Vite 7 | |
| 路由 | React Router v7 | |
| UI | Shadcn UI（Radix）+ Tailwind CSS v4 + Lucide | |
| 状态 | React `useState`（无全局状态库） | |
| HTTP | 原生 `fetch` 封装（`apiClient`） | |

### 2.3 部署与运行形态

- **本地开发（默认，免 Docker）**：SQLite 文件库 + fakeredis；`start.bat` 一键启动前后端与数据库。
- **可选真实基础设施**：`docker/docker-compose.yaml` 提供 MySQL / Redis / MinIO；切换时修改 `src/core/config.py` 的 `DATABASE_URL` 与缓存实现。
- **初始化脚本**：`bootstrap_db.py`（建库/迁移/损坏重建）、`init_data.py`（演示数据，幂等）、`wait_ready.py`（启动探活）。
- 演示账号：`admin / 123456`。

### 2.4 目录结构

```
chenguang-agent-platform/
├── .env / .env.example          # 后端环境变量
├── alembic.ini / alembic/       # 迁移配置与版本脚本
├── requirements.txt
├── bootstrap_db.py / init_data.py / wait_ready.py / start.bat
├── src/                         # 后端
│   ├── main.py                  # 应用工厂：路由/中间件/异常/生命周期
│   ├── core/                    # config / base_model / base_repository
│   │                            # base_schema / deps / exceptions / logger
│   ├── infra/                   # database / redis_cache / minio_client
│   ├── middlewares/logging.py
│   ├── modules/                 # auth captcha user role permission
│   │                            # provider model prompt knowledge tool agent
│   └── utils/                   # jwt_utils / password_utils
├── app/                         # 前端
│   ├── src/{pages,services,components,layouts,hooks}
│   └── docs/                    # 前端设计文档
└── docs/                        # 后端/产品文档（含本 PRD）
```

---

## 3. 后端架构

### 3.1 启动入口

`uvicorn src.main:app --port 8080 --reload`

`create_app()` 依次完成：创建实例 → `LoggingMiddleware`（请求耗时）→ CORS → 全局异常处理器 → 注册各模块路由（统一 `/api/v1` 前缀）。`lifespan` 负责启动/关闭时初始化日志、确保 MinIO 桶存在、释放连接池。

健康检查：`GET /health` → `{"status": "ok"}`（公开）。

### 3.2 分层架构

每个业务模块统一五件套：

```
modules/<module>/
├── api.py          # 路由层：请求 → Service → ResponseSchema
├── service.py      # 业务层：校验与业务逻辑 → Repository
├── repository.py   # 数据层：继承 BaseRepository，补充特定查询
├── model.py        # ORM 模型：继承 BaseModel
└── schema.py       # Pydantic：Create / Update / Read
```

依赖注入链：

```
API ← Depends(get_xxx_service)
  └── Service(db: AsyncSession)
        └── Repository(Model, db)
              └── BaseRepository（通用 CRUD + 分页搜索）
```

### 3.3 核心基类

- **BaseModel**：`id`（BigInteger 自增）、`created_at`、`updated_at`（数据库自动维护）。
- **BaseRepository[T]**：`get_by_id / get_all / create / update / delete / delete_by_id`，以及 `get_page(offset, limit, keyword, search_fields)` 通用分页模糊搜索。
- **ResponseSchema / PageResult**：

```python
class ResponseSchema(BaseModel, Generic[T]):
    code: int = 200
    message: str = "success"
    data: Optional[T] = None

class PageResult(BaseModel, Generic[T]):
    items: list[T] = []
    total: int = 0
    page: int = 1
    page_size: int = 20
```

### 3.4 异常与日志

- 业务异常 `BizException(code, message)`：默认返回 HTTP 200 + 业务码。
- 全局处理器：`BizException` → 对应业务码；未捕获异常 → 500。
- 日志：Loguru，`LOG_LEVEL` / `LOG_DIR` 配置。

### 3.5 数据库与迁移

```bash
alembic revision --autogenerate -m "描述"
alembic upgrade head
alembic downgrade -1
```

`alembic/env.py` 使用异步引擎，URL 取自 `settings.DATABASE_URL`。

> **注意**：项目当前使用 SQLite，`sqlite+aiosqlite` 默认不启用外键约束，模型中 `ondelete="CASCADE"` 实际不生效。涉及删除角色的逻辑必须显式清理关联表或开启 `PRAGMA foreign_keys=ON`（见 6.4.7）。

### 3.6 认证机制

1. **登录** `POST /api/v1/auth/login`：提交 `{username, password, captcha_key, captcha_code}` → 校验验证码（Redis，5 分钟过期）→ 校验密码（bcrypt）→ 返回 JWT（30 分钟）。
2. **鉴权** `Depends(get_current_user)`：从 `Authorization: Bearer <token>` 解出 `sub` → 查库 → 校验存在与启用状态。
3. **验证码** `GET /api/v1/captcha`：4 位随机字符 + UUID key，存 Redis，返回 base64 图片。

> 本期在此基础上增加**授权层**，见 6.4。

---

## 4. 前端架构

### 4.1 路由结构

```
/login                    登录（独立页面）
/                         DashboardLayout 包裹
├── /                     工作台
├── /profile /settings    个人信息 / 个人设置
├── /agents 系列          Agent 列表、创建、详情、测试、版本、监控
├── /models 系列          模型列表、供应商
├── /prompts 系列         Prompt 列表、创建、版本
├── /knowledge 系列       知识库列表、创建、详情、文档、分段、检索测试
├── /tools 系列           工具列表、创建、详情
├── /conversations 系列   对话列表、详情
├── /analytics 系列       用量、费用、效果评估
└── /system 系列          用户、角色、权限、API Key、审计、告警、设置
```

### 4.2 数据服务层（Mock/API 无缝切换）

```
services/
├── config.ts        USE_MOCK 开关 + API_BASE
├── <module>.ts      导出 USE_MOCK ? mock : api
├── types/           TypeScript 类型（镜像后端 Schema）
├── mock/            Mock 实现（内存数据 + 模拟延迟）
└── api/             真实实现（apiClient）
```

页面统一调用 `import { agentService } from '@/services/agent'`，不感知数据来源。

### 4.3 API 客户端

- `get/post/put/delete`，自动拼 query、自动解析 `data` 字段；
- 自动注入 `Authorization: Bearer <token>`（localStorage 中的 `tokenStorage`）；
- **HTTP 401 → 跳转 `/login`**；
- 业务错误码（`code !== 200`）抛 `Error`；
- 本期新增：`code === 403` 提示「无权限」，不跳转（见 6.4.6）。

### 4.4 页面与布局

- `DashboardLayout`：侧边栏导航 + 面包屑 + 用户菜单 + `<Outlet />`。
- 页面模式：`useState` 本地状态 + `useEffect` 拉取数据 + Shadcn 组件；列表页支持搜索/筛选/分页，详情页支持编辑与删除确认。

---

## 5. 数据模型

### 5.1 关系总览

```
Users ──M:N──> Roles ──M:N──> Permissions
       (user_roles)     (role_permissions)
```

### 5.2 表结构

| 表 | 关键字段 |
|---|---|
| `users` | username, email, hashed_password, is_active, is_superuser, last_login, roles(M:N) |
| `roles` | code, name, description, permissions(M:N) |
| `permissions` | code（唯一）, name, description |
| `user_roles` | user_id + role_id（复合主键） |
| `role_permissions` | role_id + permission_id（复合主键） |

### 5.3 业务模型（与前端类型对应，后端逐步落地）

| 域 | 核心对象 | 关键字段 |
|---|---|---|
| Agent | Agent / AgentVersion | 名称、类型、状态、model_id、config（模型参数/提示词/RAG/工具）、成功率、版本 |
| 模型 | Model / ModelProvider | 模型 ID、供应商、能力、上下文长度、价格、状态 |
| Prompt | Prompt / PromptVersion | 内容、变量、分类、标签、版本、状态 |
| 知识库 | KnowledgeBase / Document / Segment | 分段策略、检索策略、文档状态、分段内容与命中 |
| 工具 | Tool | 类型（内置/HTTP/自定义函数）、配置、调用统计 |
| 对话 | Conversation / Turn / Trace | 轮次、token、成本、链路步骤 |
| 系统 | User / Role / Permission / ApiKey / AuditLog / AlertRule / Settings | — |

---

## 6. 功能需求

### 6.1 认证与验证码（已实现）

| 编号 | 需求 | 说明 |
|---|---|---|
| F-1.1 | 图形验证码 | 4 位字符，Redis 5 分钟过期，返回 base64 图片与 key |
| F-1.2 | 账号密码登录 | bcrypt 校验，成功签发 JWT（HS256，30 分钟） |
| F-1.3 | 令牌校验 | 每次请求校验签名、有效期、用户存在性与启用状态 |
| F-1.4 | 前端路由守卫 | 未登录访问受保护页面跳转 `/login`（`AuthGuard`） |

### 6.2 系统管理（已实现基础功能）

| 编号 | 需求 | 说明 |
|---|---|---|
| F-2.1 | 用户管理 | 列表/搜索/分页、创建、删除、查看详情与角色 |
| F-2.2 | 角色管理 | 列表/搜索/分页、创建、修改、删除、为角色分配权限 |
| F-2.3 | 权限管理 | 列表/搜索/分页、创建、修改、删除 |
| F-2.4 | 用户赋角 | `PUT /users/{id}/roles` |
| F-2.5 | 用户修改 | **接口缺口**：`PUT /users/{id}` 未实现，本期不补 |

### 6.3 业务模块（已实现基础 CRUD）

| 模块 | 已实现能力 |
|---|---|
| 模型供应商 | CRUD、连接测试 |
| 模型 | CRUD |
| Prompt | CRUD、版本列表、发布、回滚 |
| 知识库 | 知识库 CRUD、配置更新、文档上传（MinIO）、文档列表/删除/重试、分段列表/编辑/删除、检索测试 |
| 工具 | CRUD、测试、启用/禁用 |
| Agent | CRUD、启动/停止、发布、版本列表、回滚 |
| 对话日志 / 数据统计 / 系统扩展 | **未实现**（见第 12 节） |

### 6.4 本期需求：RBAC 授权体系

> 本节为 V2.1 已批准内容，原文保留。

#### 6.4.1 背景与问题

**现状（已核对代码）**：

| 能力 | 现状 | 结论 |
|---|---|---|
| 三张表与两张关联表 | 已建 | ✅ 数据模型具备 |
| `is_superuser` 超管标识 | 已有字段 | ✅ |
| 角色↔权限、用户↔角色分配接口 | 已可用 | ✅ |
| 前端系统管理页 | 已对接后端 | ✅ |
| **登录校验覆盖面** | 73 个业务接口中，仅 2 个挂了 `get_current_user`：`GET /users/me`、`POST /knowledge-bases/{id}/documents` | ❌ 缺口 |
| **权限校验** | 全项目 0 处权限判定 | ❌ 核心缺口 |
| **新建用户角色** | `POST /users` 入参无角色，创建后无任何角色 | ❌ 缺口 |
| 权限码种子 | `init_data.py` 只有 12 条粗粒度码（5 条为 `模块:*`） | ⚠️ 需扩展 |

**问题本质**：不是新用户特殊，而是**授权层整体缺失**——认证缺口（71/73 接口未校验登录）、授权缺口（无任何权限判定）、赋权缺口（创建用户无入口赋权）。

**影响**：任何登录用户（甚至未登录者）都能执行管理操作；权限管理页形同虚设。

#### 6.4.2 目标与非目标

| 编号 | 目标 | 成功标准 |
|---|---|---|
| G1 | 全部业务接口纳入认证 | 76 个接口中，除 3 个公开接口外，73 个未登录调用一律返回 401 |
| G2 | 每个业务接口绑定权限码 | 第 7.2 节映射表 100% 落地 |
| G3 | 服务端强制判定 | 无权限返回 `code=403`，且不产生任何数据变更 |
| G4 | 新建用户可赋权、默认最小权限 | 可指定角色；不指定则仅能访问无权限码接口 |
| G5 | 权限变更即时生效 | 下一个请求即按新权限判定，无需重新登录或重启 |

**非目标（本期不做）**：

- 前端菜单/路由/按钮级权限显隐（后续版本）
- 数据级/行级权限
- API Key 认证、OAuth / SSO
- 审计日志、权限审批流、临时授权

**反目标（实现成功也算失败）**：

- 权限判断放在前端
- 给新用户默认发 `admin` 角色
- 每请求全表扫描导致 P95 明显劣化
- 硬编码「admin 用户 ID 放行」

#### 6.4.3 权限模型

```
User ──M:N──> Role ──M:N──> Permission
  │                             │
  └─ is_superuser=true ──────── 绕过全部判定
```

- 有效权限 = 全部角色权限的并集；只看编码，不关心来源角色。

**权限码规范**：`<模块>:<动作>`

- 正则：`^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\*)$`
- 全局唯一；`模块:*` 表示该模块全部动作（不是 `*:*`）
- 创建权限时模块名必须在白名单（9 个模块）内；动作可自定义（须符合正则），但只有第 7.2 节映射表中的动作会被实际校验

**匹配顺序**：

1. `is_superuser=true` → 放行
2. 命中完全相同权限码 → 放行
3. 命中 `所需模块:*` → 放行
4. 否则 `code=403`

**权限码总表（65 条 = 56 动作码 + 9 通配码）**：

| 模块 | 权限码 |
|---|---|
| 用户 | `user:list` `user:read` `user:create` `user:update` `user:delete` `user:assign` `user:*` |
| 角色 | `role:list` `role:read` `role:create` `role:update` `role:delete` `role:assign` `role:*` |
| 权限 | `permission:list` `permission:read` `permission:create` `permission:update` `permission:delete` `permission:*` |
| 供应商 | `provider:list` `provider:read` `provider:create` `provider:update` `provider:delete` `provider:test` `provider:*` |
| 模型 | `model:list` `model:read` `model:create` `model:update` `model:delete` `model:*` |
| Prompt | `prompt:list` `prompt:read` `prompt:create` `prompt:update` `prompt:delete` `prompt:publish` `prompt:*` |
| 知识库 | `knowledge:list` `knowledge:read` `knowledge:create` `knowledge:update` `knowledge:delete` `knowledge:upload` `knowledge:segment` `knowledge:retrieval` `knowledge:*` |
| 工具 | `tool:list` `tool:read` `tool:create` `tool:update` `tool:delete` `tool:test` `tool:enable` `tool:*` |
| Agent | `agent:list` `agent:read` `agent:create` `agent:update` `agent:delete` `agent:publish` `agent:run` `agent:*` |

> **动作含义**：`list`=列表/搜索，`read`=详情，`create`=新建，`update`=修改，`delete`=删除；特殊动作：`assign`=分配（角色/权限），`publish`=发布与回滚版本，`run`=启动/停止，`test`=测试（连接/工具），`enable`=启用/禁用，`upload`=上传/删除/重试文档，`segment`=编辑/删除分段，`retrieval`=检索测试。`user:update` 暂无承接接口（见 7.4）。

#### 6.4.4 内置角色预设

| 角色 | 类型 | 权限预设 | 说明 |
|---|---|---|---|
| 超管账号 | 账号属性 | 绕过判定 | 当前 `admin` 账号 |
| `admin` 角色 | 内置 | 65 条全部，**集合锁定** | 不可删除、不可改 code、不可增删权限 |
| `operator` 角色 | 内置 | 23 条（见下） | 业务可读写，系统管理只读 |
| `viewer` 角色 | 内置 | 18 条（见下） | 只读 |
| 自定义角色 | 用户创建 | 管理员配置 | 不限数量 |

**operator（23 条）**：

```
user:list, role:list, permission:list,
agent:list, agent:read, agent:run, agent:publish,
model:list, model:read,
prompt:list, prompt:read, prompt:create, prompt:update,
knowledge:list, knowledge:read, knowledge:create, knowledge:update,
knowledge:upload, knowledge:segment, knowledge:retrieval,
tool:list, tool:read, tool:test
```

**viewer（18 条）**：9 个模块各 `list` + `read`。

**内置角色可变性**：

| 能力 | `admin` | `operator` / `viewer` |
|---|---|---|
| 删除 | ❌ `4031` | ❌ `4031` |
| 修改 `code` | ❌ | ❌ |
| 修改 `name` / `description` | ✅ | ✅ |
| 修改权限集合 | ❌（固定全量） | ✅ |

#### 6.4.5 新用户默认策略与委派边界

- **默认无角色 = 无业务权限**（最小权限原则）。
- `POST /users` 支持可选 `role_ids`；不传则创建纯账号。
- 无角色用户登录后仅可访问 `GET /users/me`、`/auth/*`、`/captcha`。
- 管理员可随时用 `PUT /users/{id}/roles` 补授权限。

| 操作 | 要求 |
|---|---|
| 创建用户携带 `role_ids` | 需 `user:create` + `user:assign`；缺少 `user:assign` 时拒绝（`4035`） |
| 分配/撤销内置 `admin` 角色 | 仅超管（`4035`） |
| 为角色分配任意权限 | 持有 `role:assign` 即可 |
| 把角色分配给自己 | 允许（需 `user:assign`），不算提权 |

> **本期接受的提权路径**：同时持有 `user:assign` 与 `role:assign` 者可自建角色并给自己授满权限。收紧方案列为后续议题。

#### 6.4.6 鉴权行为规范

**公开接口（3 个）**：`POST /auth/login`、`GET /captcha`、`POST /captcha`。另有 `/health` 公开。其余一律先验登录、再验权限。

**令牌**：JWT 只含 `sub`，不含权限；每次请求按用户重新解析角色权限 → 支撑「即时生效」。

**判定流程**：解析令牌 → 超管放行 → 取角色权限并集 → 按 6.4.3 的匹配顺序判定 → 否则 `code=403`。判定必须在业务逻辑之前完成，被拒请求不得产生副作用。

**拒绝语义**：

| 场景 | HTTP | code |
|---|---|---|
| 未携带/无效/过期令牌、用户不存在/被禁用 | **401** | 401 |
| 已登录但无权限 | 200 | **403** |

```json
{"code": 403, "message": "无权限执行此操作，需要权限：user:create", "data": null}
```

> 选择理由：现状「缺 token 返回 HTTP 401、无效 token 返回 HTTP 200」不一致，且前端只在 HTTP 401 时跳转登录。统一为认证失败 HTTP 401，复用现有前端逻辑；授权失败沿用项目 HTTP 200 + 业务码风格。

**生效时效**：权限变更后下一个请求即生效；如引入缓存必须支持主动失效。

#### 6.4.7 边界与异常场景

| 场景 | 期望行为 |
|---|---|
| 用户无任何角色 / 角色全被删 | 仅可访问无权限码接口，其余 403，不影响登录 |
| 角色被删除 | 必须一并清理 `user_roles`、`role_permissions`。**注意**：SQLite 默认未启用外键，CASCADE 不生效，需显式清理或开启 `PRAGMA foreign_keys=ON` |
| 删除内置权限（65 条） | 一律拒绝（`4031`） |
| 删除自定义权限 | 被任何角色引用时拒绝（`4031`）；未被引用可删 |
| 内置角色 | 不可删除、不可改 code；admin 权限集合固定全量 |
| 删除自己 | `DELETE /users/{id}` 指向自己时拒绝（`4032`） |
| 禁用自己 / 降级最后超管 | 无对应接口，本期无法触发；`4033` 预留 |
| 新角色无权限 | 允许创建 |
| 权限码格式非法 / 模块不在白名单 | 拒绝（`4034`） |
| 权限码重复 | 拒绝（`4034`） |

---

## 7. 接口规范

### 7.1 统一响应与分页

```json
{ "code": 200, "message": "success", "data": { } }
```

```json
{ "code": 200, "message": "success",
  "data": { "items": [], "total": 100, "page": 1, "page_size": 20 } }
```

### 7.2 接口 × 权限映射（76 个：3 公开 + 1 仅登录 + 72 需权限）

**用户 `/api/v1/users`**

| 方法 | 路径 | 权限 |
|---|---|---|
| POST | `/users` | `user:create`（带 role_ids 需加 `user:assign`） |
| GET | `/users` `/users/search` | `user:list` |
| GET | `/users/{id}` `/users/{id}/roles` | `user:read` |
| PUT | `/users/{id}/roles` | `user:assign` |
| DELETE | `/users/{id}` | `user:delete` |
| GET | `/users/me` | 仅需登录 |

**角色 `/api/v1/roles`**

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/roles` `/roles/search` | `role:list` |
| GET | `/roles/{id}` | `role:read` |
| POST | `/roles` | `role:create` |
| PUT | `/roles/{id}` | `role:update` |
| DELETE | `/roles/{id}` | `role:delete` |
| PUT | `/roles/{id}/permissions` | `role:assign` |

**权限 `/api/v1/permissions`**

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/permissions` `/permissions/search` | `permission:list` |
| GET | `/permissions/{id}` | `permission:read` |
| POST | `/permissions` | `permission:create` |
| PUT | `/permissions/{id}` | `permission:update` |
| DELETE | `/permissions/{id}` | `permission:delete` |

**供应商 `/api/v1/providers`**

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/providers` | `provider:list` |
| GET | `/providers/{id}` | `provider:read` |
| POST | `/providers` | `provider:create` |
| PUT | `/providers/{id}` | `provider:update` |
| DELETE | `/providers/{id}` | `provider:delete` |
| POST | `/providers/{id}/test` | `provider:test` |

**模型 `/api/v1/models`**：GET→`model:list`；GET/{id}→`model:read`；POST→`model:create`；PUT→`model:update`；DELETE→`model:delete`

**Prompt `/api/v1/prompts`**：GET→`prompt:list`；GET/{id}、GET/{id}/versions→`prompt:read`；POST→`prompt:create`；PUT→`prompt:update`；DELETE→`prompt:delete`；POST publish / rollback→`prompt:publish`

**知识库 `/api/v1/knowledge-bases`**

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/knowledge-bases` | `knowledge:list` |
| GET | `/{id}` `/{id}/documents` `/{id}/documents/{doc}/segments` `/{id}/segments` | `knowledge:read` |
| POST | `/knowledge-bases` | `knowledge:create` |
| PUT | `/{id}` `/{id}/config` | `knowledge:update` |
| DELETE | `/{id}` | `knowledge:delete` |
| POST | `/{id}/documents`；DELETE `/{id}/documents/{doc}`；POST `.../retry` | `knowledge:upload` |
| PUT / DELETE | `/{id}/segments/{seg}` | `knowledge:segment` |
| POST | `/{id}/retrieval-test` | `knowledge:retrieval` |

**工具 `/api/v1/tools`**：GET→`tool:list`；GET/{id}→`tool:read`；POST→`tool:create`；PUT→`tool:update`；DELETE→`tool:delete`；POST test→`tool:test`；POST enable/disable→`tool:enable`

**Agent `/api/v1/agents`**：GET→`agent:list`；GET/{id}、GET/{id}/versions→`agent:read`；POST→`agent:create`；PUT→`agent:update`；DELETE→`agent:delete`；POST publish/rollback→`agent:publish`；POST start/stop→`agent:run`

### 7.3 公开接口与登录语义

见 6.4.6。补充：`GET /health` 公开。

### 7.4 契约变更

| 接口 | 变更 | 兼容性 |
|---|---|---|
| `POST /users` | 新增可选 `role_ids`；携带时需 `user:assign` | 向后兼容 |
| `GET /users/me` | 响应新增 `permissions: string[]`（超管为 `["*"]`） | 向后兼容 |
| 全部受控接口 | 认证失败 → HTTP 401；授权失败 → HTTP 200 + `code=403` | 行为变更 |

**接口缺口（登记，本期不实现）**：

| 缺口 | 说明 |
|---|---|
| `PUT /users/{id}` | 修改资料/重置密码/启用禁用均无接口；`user:update` 与 `4033` 随之延期 |
| 对话日志、数据统计、系统扩展模块 | 前端页面存在，后端未实现 |

### 7.5 前端最小配合

| 变更 | 说明 |
|---|---|
| 403 处理 | `apiClient` 收到 `code===403` 提示「无权限」，不跳转 |
| 401 回归 | 后端统一 HTTP 401 后，现有跳转逻辑无需改动但需回归验证 |
| 创建用户对话框 | 增加角色多选（可选），提交 `role_ids` |
| Mock 权限码 | 与 6.4.3 权限码表对齐（现有 `agent:use`、`conversation:read` 等需修正） |

---

## 8. 验收标准

| 编号 | Given | When | Then |
|---|---|---|---|
| AC-1 | 有效账号存在 | 未登录调用任意受控接口 | HTTP 401（`code=401`） |
| AC-2 | 新用户「张三」无角色 | 登录后调 `GET /users/me` | 200，返回本人信息 |
| AC-3 | 同上 | 调 `GET /users` | `code=403`，message 含 `user:list` |
| AC-4 | 同上 | 调 `POST /users` | `code=403`，用户未创建 |
| AC-5 | 给张三分配 viewer | 不重新登录调 `GET /users` | 200 |
| AC-6 | 张三 token 有效 | 管理员收回角色 | 下一次请求立即 403 |
| AC-7 | 超管账号 | 调用任意接口 | 全部成功 |
| AC-8 | 角色授予 `agent:*` | 调 `PUT /agents/{id}` | 200（通配符生效） |
| AC-9 | 内置 `admin` 角色 | `DELETE /roles/{admin_id}` | `4031` |
| AC-10 | 内置权限码 | `DELETE /permissions/{id}` | `4031`，未删除 |
| AC-11 | 管理员本人 | `DELETE /users/{自己}` | `4032` |
| AC-12 | 内置 `admin` 角色 | `PUT /roles/{admin_id}/permissions` 提交非全量 | `4031`，保持全量 |
| AC-13 | 提交 `User:Read` / `user-list` | `POST /permissions` | `4034` |
| AC-14 | 无权限用户调用受控接口 | 检查数据库与日志 | 无写入；日志含用户ID、接口、所需权限 |
| AC-15 | 只有 `user:create` | `POST /users` 带 `role_ids` | `4035`，未创建 |
| AC-16 | 非超管持有 `user:assign` | 分配内置 `admin` 角色 | `4035`，未分配 |

---

## 9. 非功能性需求

| 类别 | 要求 |
|---|---|
| 性能 | 权限判定新增查询 ≤ 2 次/请求；P95 延迟增加 ≤ 20ms；不达标再引入 Redis 缓存 |
| 一致性 | 权限变更即时生效；缓存必须支持主动失效 |
| 安全 | 服务端判定；错误信息不泄露业务数据；403 先于业务逻辑 |
| 可观测 | 403 落日志（用户ID、接口、所需权限、时间） |
| 可维护 | 新接口须同步声明权限码；映射关系以 7.2 节为准 |
| 兼容 | 超管/管理员行为不变；未登录调用由「成功」变为 401（预期收紧） |

---

## 10. 开发约定

### 10.1 后端新增模块

1. `src/modules/<name>/` 下建 `model.py`（继承 BaseModel）
2. `schema.py`（Create/Update/Read）
3. `repository.py`（继承 `BaseRepository[T]`，定义 `SEARCH_FIELDS`）
4. `service.py`（注入 Repository）
5. `api.py`（`Depends` 注入 Service；按 7.2 声明权限码）
6. `src/main.py` 注册路由
7. `alembic/env.py` 导入模型
8. `alembic revision --autogenerate` + `upgrade head`

### 10.2 前端新增页面/接口

1. `pages/<module>/` 建页面组件并在 `index.ts` 导出
2. `App.tsx` 注册路由、`DashboardLayout.tsx` 加菜单
3. `services/types/<module>.ts` 定义类型
4. `services/mock/<module>.ts` + `services/api/<module>.ts`
5. `services/<module>.ts` 做 Mock/API 切换导出

### 10.3 命名与风格

- 后端：PEP 8 / PEP 257，必须类型提示；Pydantic v2、SQLAlchemy 2.0 类型化
- 前端：TypeScript strict；组件 PascalCase、单文件一组件；服务单例导出；API 类型镜像后端 Schema
- 提交：单行中文摘要；分支 `Feat_xxx`

---

## 11. 环境搭建

### 11.1 一键启动（推荐）

```bat
start.bat
```

自动完成：Python 环境校验与虚拟环境修复 → 依赖安装（含镜像源兜底）→ 数据库初始化 → 前端依赖 → 启动后端 8080 / 前端 5173 → 打开浏览器。

> `start.bat` 必须保持 **GBK 编码 + CRLF 换行**，仓库已用 `.gitattributes` 锁定。

### 11.2 手动启动

```bash
# 后端
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python bootstrap_db.py
.venv\Scripts\python -m uvicorn src.main:app --host 127.0.0.1 --port 8080 --reload

# 前端
cd app
npm install
npm run dev            # 默认使用 .env.local 配置（真实 API）
```

### 11.3 可选真实基础设施

```bash
docker compose -f docker/docker-compose.yaml up -d   # MySQL / Redis / MinIO
```

切换后需同步修改 `src/core/config.py` 的 `DATABASE_URL` 与缓存客户端实现。

### 11.4 健康检查

- 后端：`GET http://localhost:8080/health`
- 前端：`http://localhost:5173`
- 默认账号：`admin / 123456`

---

## 12. 待实现功能清单

### 12.1 本期（RBAC，见第 6.4 节）

1. 73 个接口挂载认证、72 个挂载权限判定
2. 65 条权限码与 3 个内置角色的数据播种（Alembic 数据迁移 + 启动幂等补齐）
3. 权限判定的业务码体系（4031–4035）
4. `GET /users/me` 返回有效权限列表
5. `POST /users` 支持 `role_ids`
6. 前端 403 提示、用户创建角色多选、Mock 权限码对齐

### 12.2 后续版本

| 编号 | 功能 | 优先级 |
|---|---|---|
| F-12.1 | `PUT /users/{id}`（含启用/禁用、重置密码）与 `4033` 规则 | 高 |
| F-12.2 | 前端菜单/路由/按钮级权限显隐 | 中 |
| F-12.3 | 对话日志后端（Conversation / Turn / Trace） | 高 |
| F-12.4 | 数据统计后端（用量、费用、效果评估） | 中 |
| F-12.5 | 系统扩展后端（API Key、审计日志、告警规则、系统设置） | 中 |
| F-12.6 | 前端表单校验（React Hook Form + Zod） | 中 |
| F-12.7 | 前端图表（Recharts） | 中 |
| F-12.8 | 委派上限（操作者只能授出自己拥有的权限） | 低 |

---

## 13. 范围边界

本期不做：

1. 前端菜单/路由/按钮级权限显隐
2. 数据级/行级权限
3. API Key 认证与限流
4. 审计日志
5. 权限模板、批量授权、审批流
6. 多租户隔离
7. 委派上限

---

## 14. 风险与未决问题

| 编号 | 类型 | 描述 | 应对 |
|---|---|---|---|
| R1 | 兼容 | 非超管身份下前端页面会开始收到 403，可能空白 | 本期只做 403 提示；演示用管理员 |
| R2 | 数据 | 存量库不会自动获得新权限码 | Alembic 数据迁移 + 启动幂等补齐 |
| R3 | 体验 | 65 条权限码偏复杂 | 内置角色预设 + 页面按模块分组 |
| R4 | 安全 | `user:assign`+`role:assign` 可自授满权限 | 本期接受，记入后续议题 |
| R5 | 数据 | SQLite 外键未启用，删角色留孤儿行 | 显式清理或开 `PRAGMA foreign_keys=ON` |
| R6 | 一致 | 前端 Mock 权限码与后端不一致 | 按 6.4.3 对齐（7.5） |
| Q1 | 未决 | `PUT /users/{id}` 排期 | 需求已登记，见 12.2 |
| Q2 | 未决 | 是否引入权限缓存 | 先直查库，压测不达标再评估 |

---

## 15. 附录

### 15.1 现有 12 条权限码兼容性

| 现有码 | 新体系 |
|---|---|
| `user:list/create/update/delete`、`role:list`、`role:assign`、`permission:list` | 同名保留 |
| `agent:*` `model:*` `prompt:*` `knowledge:*` `tool:*` | 同名保留（通配语义），自动覆盖该模块细分码 |

**结论**：现有数据与角色配置零破坏，新体系是超集。

### 15.2 相关文档

| 文档 | 说明 |
|---|---|
| `docs/PROJECT_SPEC.md` | V1 系统说明书（历史基线，已被本文档整合替代） |
| `docs/prd/PROJECT_PRD_V2.md` | V2.1 RBAC 需求（已批准，原文已并入 6.4 节） |
| `app/docs/00-架构总览.md` ~ `10-API接口规范.md` | 前端各模块设计文档 |
| `CLAUDE.md` / `AGENTS.md` | 项目记忆与协作指南 |

### 15.3 关键依赖清单

**后端（Python）**

| 包 | 用途 |
|---|---|
| fastapi / uvicorn | Web 框架 / ASGI 服务器 |
| sqlalchemy / asyncmy / aiosqlite | 异步 ORM / MySQL 驱动 / SQLite 驱动 |
| alembic | 数据库迁移 |
| pydantic / pydantic-settings | 数据校验 / 配置管理 |
| redis / fakeredis | 异步 Redis 客户端 / 本地内存实现 |
| PyJWT / bcrypt | JWT 编解码 / 密码加密 |
| captcha + pillow | 图形验证码 |
| loguru | 日志 |

**前端（Node.js）**

| 包 | 用途 |
|---|---|
| react / react-dom / react-router-dom | UI 框架与路由 |
| radix-ui（Shadcn 底层） | 无样式 UI 原语 |
| tailwindcss / clsx / tailwind-merge / class-variance-authority | 样式体系 |
| lucide-react | 图标 |
| vite / typescript | 构建与类型系统 |

### 15.4 术语表

| 术语 | 含义 |
|---|---|
| 认证 | 确认「你是谁」（JWT） |
| 授权 | 确认「你能做什么」（RBAC） |
| 权限码 | `模块:动作` 字符串 |
| 内置角色 | `admin` / `operator` / `viewer`，不可删除 |
| 超管 | `is_superuser=true`，绕过判定 |
| 通配权限 | `模块:*`，不是 `*:*` |

---

*本文档为整合后的产品需求基线，替代 `PROJECT_SPEC.md` 与 `PROJECT_PRD_V2.md` 单独阅读。*
