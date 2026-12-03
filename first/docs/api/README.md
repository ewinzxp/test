# 辰光 Agent 平台 · API 文档

| 项目 | 内容 |
|---|---|
| 文档版本 | V1.0 |
| 编写日期 | 2026-12-03 |
| 状态 | **待审**（AI 复核完成，待用户人工复核） |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md`（6.4 / 7.2 / 8） |
| 测试基线 | `docs/test/backend/RBAC-单元测试报告.md`（129 用例通过） |
| 代码基线 | `src/main.py` 路由表（2026-12-03 实跑 `app.routes` 核对） |
| 文档定位 | 全项目 HTTP API 参考，风格对齐 FastAPI `/docs` 与 Swagger UI |

---

## 0. 文档导航

| 模块 | 文档 | 路由前缀 | 接口数 |
|---|---|---|---:|
| 认证 | [auth-api.md](auth-api.md) | `/api/v1/auth` | 1 |
| 验证码 | [captcha-api.md](captcha-api.md) | `/api/v1/captcha` | 2 |
| 用户 | [user-api.md](user-api.md) | `/api/v1/users` | 8 |
| 角色 | [role-api.md](role-api.md) | `/api/v1/roles` | 7 |
| 权限 | [permission-api.md](permission-api.md) | `/api/v1/permissions` | 6 |
| 模型供应商 | [provider-api.md](provider-api.md) | `/api/v1/providers` | 6 |
| 模型 | [model-api.md](model-api.md) | `/api/v1/models` | 5 |
| Prompt | [prompt-api.md](prompt-api.md) | `/api/v1/prompts` | 8 |
| 知识库 | [knowledge-api.md](knowledge-api.md) | `/api/v1/knowledge-bases` | 15 |
| 工具 | [tool-api.md](tool-api.md) | `/api/v1/tools` | 8 |
| Agent | [agent-api.md](agent-api.md) | `/api/v1/agents` | 10 |
| 健康检查 | 本文档 §1.3 | `/health` | 1 |

**合计 77 个 HTTP 接口** = 4 个公开（含 `/health`）+ 1 个仅需登录 + 72 个需权限。

> 数量核对：PRD 7.2 的「76 个」不含 `/health`；测试报告将 `/health` 计入公开接口后为 77 个。本文档以实际路由表为准。

---

## 1. 概述

### 1.1 服务信息

| 项 | 值 |
|---|---|
| 服务名 | 由 `settings.APP_NAME` 决定（默认 `MyApp`） |
| 框架 | FastAPI（Python 3.13，异步） |
| 版本 | `1.0.0` |
| API 基础路径 | `http://127.0.0.1:8080/api/v1` |
| 健康检查 | `GET http://127.0.0.1:8080/health`（不带 `/api/v1`） |
| 请求格式 | `application/json`（文件上传为 `multipart/form-data`） |
| 响应格式 | `application/json; charset=utf-8` |
| 默认账号 | `admin / 123456` |

### 1.2 交互式文档

FastAPI 自动生成，可直接在浏览器调试：

| 文档 | 地址 |
|---|---|
| Swagger UI | `http://127.0.0.1:8080/docs` |
| ReDoc | `http://127.0.0.1:8080/redoc` |
| OpenAPI JSON | `http://127.0.0.1:8080/openapi.json` |

### 1.3 健康检查（公开）

```
GET /health
```

响应**不使用**统一信封：

```json
{ "status": "ok" }
```

### 1.4 CORS

允许来源（精确匹配，非 `*`）：

- `http://localhost:3000`
- `http://localhost:5173`

允许全部方法与请求头，允许携带凭证。

---

## 2. 鉴权与授权

### 2.1 登录流程

```
① GET  /api/v1/captcha          → { key, image(base64) }
② POST /api/v1/auth/login       → { access_token, token_type }
③ GET  /api/v1/users/me         → { ..., permissions: [...] }
④ 后续请求携带 Authorization: Bearer <access_token>
```

验证码存于 Redis（本地为 fakeredis），有效期 **5 分钟**，校验成功后立即删除。

### 2.2 令牌

| 项 | 说明 |
|---|---|
| 类型 | JWT（HS256） |
| 有效期 | 30 分钟 |
| 传输 | `Authorization: Bearer <token>` |
| 载荷 | `sub`（用户 ID 字符串）、`username`、`email`、`iat`、`exp` |
| 权限 | **不放在令牌中**；每次请求实时查库计算，权限变更下一请求即生效 |

### 2.3 接口访问级别

| 级别 | 说明 | 接口 |
|---|---|---|
| 公开 | 无需令牌 | `POST /auth/login`、`GET /captcha`、`POST /captcha`、`GET /health` |
| 仅需登录 | 有效令牌即可 | `GET /users/me` |
| 需权限 | 令牌 + 权限码 | 其余 72 个接口 |

### 2.4 认证失败与授权失败

| 场景 | HTTP | 响应体 |
|---|---:|---|
| 未携带 `Authorization` 头 | **401** | `{"detail":"Not authenticated"}`（FastAPI `OAuth2PasswordBearer` 直接返回，无信封） |
| 令牌非法 / 过期 | **401** | `{"code":401,"message":"未登录或 token 已过期","data":null}` |
| 令牌有效但用户不存在 | **401** | `{"code":401,"message":"用户不存在","data":null}` |
| 用户被禁用 | **401** | `{"code":401,"message":"账号已被禁用","data":null}` |
| 已登录但无所需权限 | **200** | `{"code":403,"message":"无权限执行此操作，需要权限：<code>","data":null}` |
| 权限拒绝日志 | — | Loguru 记录 `user_id / username / method / path / required` |

> 只有业务码 `401` 会映射为 HTTP 401，其余业务异常（含 403）一律 HTTP 200 + 业务码，这是项目统一约定。

### 2.5 权限模型

```
User ──M:N──> Role ──M:N──> Permission
  └─ is_superuser=true ──> 绕过全部判定
```

- 有效权限 = 用户全部角色权限码的并集（SQL 一次 JOIN 查询）。
- 权限码格式：`^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\*)$`，模块名必须在 9 个白名单内。
- 匹配顺序：超管放行 → 精确匹配 → 同模块 `模块:*` → 拒绝。**不存在全局 `*` 通配**。
- 超管 `GET /users/me` 返回 `permissions: ["*"]`。

### 2.6 权限码总表（65 条 = 56 动作码 + 9 通配码）

| 模块 | 动作码 | 通配码 |
|---|---|---|
| 用户 `user` | `user:list` `user:read` `user:create` `user:update` `user:delete` `user:assign` | `user:*` |
| 角色 `role` | `role:list` `role:read` `role:create` `role:update` `role:delete` `role:assign` | `role:*` |
| 权限 `permission` | `permission:list` `permission:read` `permission:create` `permission:update` `permission:delete` | `permission:*` |
| 供应商 `provider` | `provider:list` `provider:read` `provider:create` `provider:update` `provider:delete` `provider:test` | `provider:*` |
| 模型 `model` | `model:list` `model:read` `model:create` `model:update` `model:delete` | `model:*` |
| Prompt `prompt` | `prompt:list` `prompt:read` `prompt:create` `prompt:update` `prompt:delete` `prompt:publish` | `prompt:*` |
| 知识库 `knowledge` | `knowledge:list` `knowledge:read` `knowledge:create` `knowledge:update` `knowledge:delete` `knowledge:upload` `knowledge:segment` `knowledge:retrieval` | `knowledge:*` |
| 工具 `tool` | `tool:list` `tool:read` `tool:create` `tool:update` `tool:delete` `tool:test` `tool:enable` | `tool:*` |
| Agent `agent` | `agent:list` `agent:read` `agent:create` `agent:update` `agent:delete` `agent:publish` `agent:run` | `agent:*` |

> `user:update` 当前无承接接口（`PUT /users/{id}` 未实现）。

### 2.7 内置角色

| 角色 | 权限 | 可变性 |
|---|---|---|
| 超管账号（`is_superuser=true`） | 绕过判定 | 账号属性，非角色 |
| `admin` | 65 条全量，集合锁定 | 不可删除、不可改 code、不可改权限集合 |
| `operator` | 23 条（业务读写 + 系统只读） | 不可删除、不可改 code，可改权限集合 |
| `viewer` | 18 条（9 模块 × list/read） | 同上 |

**operator 23 条**：

```
user:list, role:list, permission:list,
agent:list, agent:read, agent:run, agent:publish,
model:list, model:read,
prompt:list, prompt:read, prompt:create, prompt:update,
knowledge:list, knowledge:read, knowledge:create, knowledge:update,
knowledge:upload, knowledge:segment, knowledge:retrieval,
tool:list, tool:read, tool:test
```

**viewer 18 条**：9 个模块各 `list` + `read`。

---

## 3. 通用约定

### 3.1 统一响应信封

除 `GET /health` 外，所有接口返回：

```json
{
  "code": 200,
  "message": "success",
  "data": {}
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `code` | int | 业务码；`200` 表示成功 |
| `message` | string | 提示信息；默认 `success`，删除类接口为 `删除成功` 等 |
| `data` | any / null | 业务数据；无返回值时为 `null` |

### 3.2 分页

分页接口的 `data` 为 `PageResult<T>`：

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "page_size": 10
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `items` | array | 当前页数据 |
| `total` | int | 满足条件的总条数 |
| `page` | int | 当前页码 |
| `page_size` | int | 每页条数 |

### 3.3 通用查询参数

所有分页/搜索接口（`*/search` 与各模块列表）共用 `PageParams`：

| 参数 | 位置 | 类型 | 必填 | 默认值 | 约束 | 说明 |
|---|---|---|---|---|---|---|
| `page` | query | int | 否 | `1` | `>= 1` | 页码 |
| `page_size` | query | int | 否 | `10` | `1 ~ 100` | 每页条数 |
| `keyword` | query | string | 否 | — | — | 模糊搜索关键词 |

各模块的搜索字段（`LIKE %keyword%`，多字段 OR）：

| 模块 | 搜索字段 |
|---|---|
| 用户 | `username`、`email` |
| 角色 | `name`、`code` |
| 权限 | `code`、`name` |
| 供应商 | `name`、`type` |
| 模型 | `name`、`model_id` |
| Prompt | `name`、`category` |
| 知识库 | `name`、`description` |
| 工具 | `name`、`description` |
| Agent | `name`、`description` |

结果统一按 `id ASC` 排序。

### 3.4 HTTP 状态码

| HTTP | 何时出现 |
|---:|---|
| 200 | 成功；以及除认证失败外的全部业务异常（业务码见响应体） |
| 401 | 未携带 / 无效 / 过期令牌，用户不存在或被禁用 |
| 307 | 访问无尾斜杠的 `GET /roles`、`GET /permissions` 时重定向到带 `/` 的规范路径 |
| 422 | 请求体/参数未通过 Pydantic 校验（FastAPI 默认格式 `{"detail":[...]}`） |
| 500 | 未捕获异常 |

### 3.5 ID、时间与字段命名

- 所有主键为自增整数 `int`（Python 侧 `BigInteger`，SQLite 下为 `INTEGER`）。
- 时间字段为 ISO 8601 字符串（无时区后缀，如 `2026-12-03T10:30:00`），由数据库维护。
- 字段命名统一 `snake_case`。
- 响应中不返回密码哈希、API Key 等敏感字段。

### 3.6 错误码总表

| code | HTTP | 默认 message | 所属模块 / 场景 |
|---:|---:|---|---|
| 200 | 200 | success | 成功 |
| 400 | 200 | 请求参数错误 / 自定义 | 通用参数错误；用户名/邮箱重复；角色重复或不存在 |
| 401 | **401** | 未登录或 token 已过期 | 认证失败 |
| 403 | 200 | 无权限执行此操作，需要权限：`<code>` | 授权失败 |
| 404 | 200 | 用户不存在 | 用户详情不存在 |
| 4031 | 200 | 自定义 | 内置数据保护（角色/权限/admin 权限集合） |
| 4032 | 200 | 不能删除当前登录账号 | 删除自己 |
| 4033 | 200 | — | 预留：降级最后一个超管 |
| 4034 | 200 | 权限码格式不合法 / 权限码已存在 | 权限码非法或重复 |
| 4035 | 200 | 自定义 | 委派越界（admin 角色、携带角色创建用户） |
| 40003 | 200 | 权限不存在 | 权限详情不存在 |
| 10001 | 200 | 验证码不存在或已过期 | 验证码 |
| 10002 | 200 | 验证码错误 / 用户不存在 | 验证码与登录（**同码复用**） |
| 10003 | 200 | 密码错误 | 登录 |
| 10004 | 200 | 用户已被禁用 | 登录 |
| 30001 | 200 | 用户不存在 | 用户分配角色 |
| 30002 | 200 | 有部分角色不存在 | 用户角色绑定 |
| 40001 | 200 | 供应商 `<name>` 已存在 | 供应商 |
| 40002 | 200 | 供应商不存在 | 供应商 |
| 41001 | 200 | 模型 `<model_id>` 已存在 | 模型 |
| 41002 | 200 | 供应商不存在 | 模型关联校验 |
| 41003 | 200 | 模型不存在 | 模型 |
| 42001 | 200 | Prompt 不存在 | Prompt |
| 42002 | 200 | 版本不存在 | Prompt 版本 |
| 43001 | 200 | 知识库不存在 | 知识库 |
| 43002 | 200 | 文档不存在 / 不支持的文件类型 | 知识库文档 |
| 43003 | 200 | 分段不存在 | 知识库分段 |
| 43011 | 200 | 只有失败的文档才能重试 | 知识库文档 |
| 44001 | 200 | 工具 `<name>` 已存在 | 工具 |
| 44002 | 200 | 工具不存在 | 工具 |
| 45001 | 200 | Agent 不存在 | Agent |
| 45002 | 200 | Agent 已在运行中 | Agent 启动 |
| 45003 | 200 | Agent 已停止 | Agent 停止 |
| 45004 | 200 | 版本不存在 | Agent 版本 |
| 500 | **500** | 服务器内部错误 | 未捕获异常 |

---

## 4. 接口总览

### 4.1 认证与验证码

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 1 | POST | `/auth/login` | 用户登录 | 公开 |
| 2 | GET | `/captcha` | 获取图形验证码 | 公开 |
| 3 | POST | `/captcha` | 校验验证码 | 公开 |

### 4.2 用户（8）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 4 | POST | `/users` | 创建用户 | `user:create`（带 `role_ids` 另需 `user:assign`） |
| 5 | GET | `/users/search` | 分页搜索用户 | `user:list` |
| 6 | GET | `/users/me` | 当前登录用户 | 仅需登录 |
| 7 | GET | `/users` | 用户列表（offset/limit） | `user:list` |
| 8 | GET | `/users/{user_id}` | 用户详情（含角色） | `user:read` |
| 9 | GET | `/users/{user_id}/roles` | 用户角色列表 | `user:read` |
| 10 | PUT | `/users/{user_id}/roles` | 分配用户角色 | `user:assign` |
| 11 | DELETE | `/users/{user_id}` | 删除用户 | `user:delete` |

### 4.3 角色（7）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 12 | POST | `/roles` | 创建角色 | `role:create` |
| 13 | GET | `/roles/search` | 分页搜索角色 | `role:list` |
| 14 | GET | `/roles/` | 角色列表 | `role:list` |
| 15 | GET | `/roles/{role_id}` | 角色详情 | `role:read` |
| 16 | PUT | `/roles/{role_id}` | 更新角色 | `role:update` |
| 17 | DELETE | `/roles/{role_id}` | 删除角色 | `role:delete` |
| 18 | PUT | `/roles/{role_id}/permissions` | 分配角色权限 | `role:assign` |

### 4.4 权限（6）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 19 | POST | `/permissions` | 创建权限 | `permission:create` |
| 20 | GET | `/permissions/search` | 分页搜索权限 | `permission:list` |
| 21 | GET | `/permissions/` | 权限列表 | `permission:list` |
| 22 | GET | `/permissions/{permission_id}` | 权限详情 | `permission:read` |
| 23 | PUT | `/permissions/{permission_id}` | 更新权限 | `permission:update` |
| 24 | DELETE | `/permissions/{permission_id}` | 删除权限 | `permission:delete` |

### 4.5 模型供应商（6）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 25 | POST | `/providers` | 创建供应商 | `provider:create` |
| 26 | GET | `/providers` | 供应商列表 | `provider:list` |
| 27 | GET | `/providers/{provider_id}` | 供应商详情 | `provider:read` |
| 28 | PUT | `/providers/{provider_id}` | 更新供应商 | `provider:update` |
| 29 | DELETE | `/providers/{provider_id}` | 删除供应商 | `provider:delete` |
| 30 | POST | `/providers/{provider_id}/test` | 测试连接 | `provider:test` |

### 4.6 模型（5）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 31 | POST | `/models` | 添加模型 | `model:create` |
| 32 | GET | `/models` | 模型列表 | `model:list` |
| 33 | GET | `/models/{model_id}` | 模型详情 | `model:read` |
| 34 | PUT | `/models/{model_id}` | 更新模型 | `model:update` |
| 35 | DELETE | `/models/{model_id}` | 删除模型 | `model:delete` |

### 4.7 Prompt（8）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 36 | POST | `/prompts` | 创建 Prompt | `prompt:create` |
| 37 | GET | `/prompts` | Prompt 列表 | `prompt:list` |
| 38 | GET | `/prompts/{prompt_id}` | Prompt 详情 | `prompt:read` |
| 39 | PUT | `/prompts/{prompt_id}` | 更新 Prompt | `prompt:update` |
| 40 | DELETE | `/prompts/{prompt_id}` | 删除 Prompt | `prompt:delete` |
| 41 | POST | `/prompts/{prompt_id}/publish` | 发布新版本 | `prompt:publish` |
| 42 | GET | `/prompts/{prompt_id}/versions` | 版本列表 | `prompt:read` |
| 43 | POST | `/prompts/{prompt_id}/rollback` | 回滚版本 | `prompt:publish` |

### 4.8 知识库（15）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 44 | POST | `/knowledge-bases` | 创建知识库 | `knowledge:create` |
| 45 | GET | `/knowledge-bases` | 知识库列表 | `knowledge:list` |
| 46 | GET | `/knowledge-bases/{kb_id}` | 知识库详情 | `knowledge:read` |
| 47 | PUT | `/knowledge-bases/{kb_id}` | 更新知识库 | `knowledge:update` |
| 48 | PUT | `/knowledge-bases/{kb_id}/config` | 更新分段/检索配置 | `knowledge:update` |
| 49 | DELETE | `/knowledge-bases/{kb_id}` | 删除知识库 | `knowledge:delete` |
| 50 | POST | `/knowledge-bases/{kb_id}/documents` | 上传文档 | `knowledge:upload` |
| 51 | GET | `/knowledge-bases/{kb_id}/documents` | 文档列表 | `knowledge:read` |
| 52 | DELETE | `/knowledge-bases/{kb_id}/documents/{doc_id}` | 删除文档 | `knowledge:upload` |
| 53 | POST | `/knowledge-bases/{kb_id}/documents/{doc_id}/retry` | 重试失败文档 | `knowledge:upload` |
| 54 | GET | `/knowledge-bases/{kb_id}/documents/{doc_id}/segments` | 文档分段列表 | `knowledge:read` |
| 55 | GET | `/knowledge-bases/{kb_id}/segments` | 分段列表 | `knowledge:read` |
| 56 | PUT | `/knowledge-bases/{kb_id}/segments/{seg_id}` | 编辑分段 | `knowledge:segment` |
| 57 | DELETE | `/knowledge-bases/{kb_id}/segments/{seg_id}` | 删除分段 | `knowledge:segment` |
| 58 | POST | `/knowledge-bases/{kb_id}/retrieval-test` | 检索测试 | `knowledge:retrieval` |

### 4.9 工具（8）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 59 | POST | `/tools` | 注册工具 | `tool:create` |
| 60 | GET | `/tools` | 工具列表 | `tool:list` |
| 61 | GET | `/tools/{tool_id}` | 工具详情 | `tool:read` |
| 62 | PUT | `/tools/{tool_id}` | 更新工具 | `tool:update` |
| 63 | DELETE | `/tools/{tool_id}` | 删除工具 | `tool:delete` |
| 64 | POST | `/tools/{tool_id}/enable` | 启用工具 | `tool:enable` |
| 65 | POST | `/tools/{tool_id}/disable` | 禁用工具 | `tool:enable` |
| 66 | POST | `/tools/{tool_id}/test` | 测试工具 | `tool:test` |

### 4.10 Agent（10）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 67 | POST | `/agents` | 创建 Agent | `agent:create` |
| 68 | GET | `/agents` | Agent 列表 | `agent:list` |
| 69 | GET | `/agents/{agent_id}` | Agent 详情 | `agent:read` |
| 70 | PUT | `/agents/{agent_id}` | 更新 Agent | `agent:update` |
| 71 | DELETE | `/agents/{agent_id}` | 删除 Agent | `agent:delete` |
| 72 | POST | `/agents/{agent_id}/start` | 启动 Agent | `agent:run` |
| 73 | POST | `/agents/{agent_id}/stop` | 停止 Agent | `agent:run` |
| 74 | POST | `/agents/{agent_id}/publish` | 发布版本 | `agent:publish` |
| 75 | GET | `/agents/{agent_id}/versions` | 版本列表 | `agent:read` |
| 76 | POST | `/agents/{agent_id}/rollback` | 回滚版本 | `agent:publish` |

### 4.11 健康检查（1）

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 77 | GET | `/health` | 健康检查 | 公开 |

---

## 5. 快速开始

```bash
BASE=http://127.0.0.1:8080/api/v1

# 1. 获取验证码（记录 key；用任意 OCR 或查看 image 识别 code）
curl -s $BASE/captcha

# 2. 登录
curl -s -X POST $BASE/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"123456","captcha_key":"<key>","captcha_code":"<code>"}'

# 3. 查看当前用户与有效权限
curl -s $BASE/users/me -H "Authorization: Bearer <access_token>"

# 4. 调用受控接口
curl -s "$BASE/users/search?page=1&page_size=10" \
  -H "Authorization: Bearer <access_token>"
```

---

## 6. 已知缺口与实现差异

| 编号 | 项 | 说明 |
|---|---|---|
| GAP-1 | `PUT /users/{id}` 未实现 | 修改资料、重置密码、启用/禁用均无接口；`user:update` 与 `4033` 随之延期 |
| GAP-2 | 检索测试未实现 | `POST /knowledge-bases/{id}/retrieval-test` 当前固定返回 `data: null` |
| GAP-3 | 对话日志、数据统计、系统扩展模块后端未实现 | 前端页面存在，无对应 API |
| GAP-4 | 供应商连接测试为模拟实现 | 固定写入 `connected` 并返回 `latency_ms: 128` |
| GAP-5 | 工具测试为模拟实现 | 固定返回 `success: true` 与回显输入 |
| GAP-6 | `created_by` / `published_by` 当前为 `null` | 创建/发布 API 未把当前用户传给 Service（上传文档的 `uploaded_by` 已正确写入） |
| GAP-7 | 供应商 `model_count` 恒为 `0` | Service 未计算关联模型数 |
| GAP-8 | 列表接口风格不统一 | 用户列表用 `offset/limit` 且不分页包装；其余模块用 `page/page_size` + `PageResult` |
| GAP-9 | 部分接口缺少存在性校验 | `GET /users/{id}/roles` 对不存在用户可能返回 500；`GET /prompts/{id}/versions`、`GET /agents/{id}/versions` 返回空数组 |
| GAP-10 | 尾斜杠路径 | `GET /roles`、`GET /permissions` 依赖 FastAPI 307 重定向到 `GET /roles/`、`GET /permissions/` |

---

## 7. 变更与复核

### 7.1 变更记录

| 日期 | 版本 | 说明 |
|---|---|---|
| 2026-12-03 | V1.0 | 依据 PRD V3、RBAC 测试报告与实际路由表生成全量 API 文档 |

### 7.2 AI 复核摘要

- **事实核验**：77 个接口逐条比对 `src/main.py` 实际注册路由（实跑 `app.routes` 输出）；路径、方法、权限码与 PRD 7.2、测试报告一致。
- **契约核验**：请求/响应字段逐项对照各模块 `schema.py`；错误码对照 `core/exceptions.py` 与各 `service.py` 实际抛出值。
- **行为核验**：认证失败 HTTP 401、授权失败 HTTP 200 + `code=403` 与 `exceptions.py`、`rbac/permissions.py` 实现一致；分页默认值以 `PageParams` 实际值为准（`page_size=10`）。
- **差异登记**：PRD 未覆盖或实现与描述不一致处已列入 §6，避免读者误信。

### 7.3 待确认点

1. §6 GAP-1 ~ GAP-10 是否作为本期已知边界接受。
2. 用户列表接口（`offset/limit`、无 `PageResult`）是否计划在下期统一为分页风格。
3. 是否同意本文档采用「总览 + 分模块」的多文件组织方式，而非单文件。
