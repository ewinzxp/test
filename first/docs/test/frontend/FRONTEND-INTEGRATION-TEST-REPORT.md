# 前端联调测试报告（真实后端）

| 项目 | 内容 |
|---|---|
| 文档版本 | V2.0 |
| 测试日期 | 2026-12-03 |
| 文档状态 | **待人工复核**（AI 自检已完成，见第 12 节） |
| 被测版本 | `app/` + `src/` 当前工作区（前后端联调） |
| 需求依据 | `docs/prd/PROJECT_PRD_V3.md`（6.4、7.2、7.4、7.5、8）<br>`docs/api/*-api.md`（11 个模块接口契约） |
| 测试类型 | 真实后端集成测试（HTTP + 前端服务层 + 页面组件），不含 Mock |
| 测试结论 | **通过**：4 个测试文件、39 个用例全部通过，0 失败 |
| 替代关系 | 本报告替代已删除的 `RBAC-MOCK-TEST-REPORT.md`；Mock 测试代码已同步移除 |

---

## 1. 结论摘要

| 指标 | 结果 |
|---|---|
| 测试文件 | 4 / 4 通过 |
| 测试用例 | 39 / 39 通过（0 失败、0 跳过） |
| 语句覆盖率 | 76.56%（98 / 128） |
| 分支覆盖率 | 57.31%（47 / 82） |
| 函数覆盖率 | 67.79%（40 / 59） |
| 行覆盖率 | 80.16%（97 / 121） |
| 后端联调接口 | 认证 / RBAC / 供应商 / 模型 / Prompt / 知识库 / 工具 / Agent 全部连通 |
| 生产打包 | `vite build` 成功（4.41s） |
| 后端单元测试 | 136 通过 / 2 失败（均为环境或历史遗留，见 10.3） |

> **结论**：前端在 `VITE_USE_MOCK=false` 下已与 FastAPI 后端完成真实联调。PRD V3 第 8 节 AC-1 ~ AC-16 均可由集成用例覆盖并通过；联调过程中发现并修复 8 处前后端契约/行为不一致（见第 9 节）。

---

## 2. 测试目的与范围

### 2.1 目的

1. 验证前端在真实后端下可完成认证、授权与三大系统管理页面的完整闭环。
2. 验证 `docs/api/*-api.md` 描述的请求/响应契约与后端实现、前端适配层三方一致。
3. 验证 PRD V3 RBAC 权限判定、业务码（403/4031/4032/4034/4035）与即时生效语义。
4. 用真实 HTTP 链路替代 Mock，作为后续回归基线。

### 2.2 范围内

- 认证：健康检查、验证码、登录失败、401 语义、令牌注入。
- RBAC：65 条权限、3 个内置角色、用户/角色/权限 CRUD、越权与内置保护。
- 业务模块：供应商、模型、Prompt、知识库、工具、Agent 的 CRUD 与核心动作。
- 前端适配层：`apiClient`、`apiRbacService`、业务模块 `api/*` 服务。
- 页面组件：用户管理、角色管理、权限管理页对接真实数据。

### 2.3 范围外

- 图形验证码自动识别（无法在无浏览器环境完成，测试改用同密钥签发 JWT，见 3.3）。
- 知识库文档真实上传（本机 MinIO 未启动，上传链路未执行）。
- 对话日志、数据统计、系统扩展模块（PRD 12.2 明确后端未实现）。
- 浏览器端 E2E、视觉回归、菜单/按钮级权限显隐（PRD 非目标）。

---

## 3. 测试环境

| 项 | 版本 / 说明 |
|---|---|
| 操作系统 | Windows 11 Home China (10.0.26100) |
| Node.js | v26.13.1 |
| npm | 11.20.0 |
| React | 19.2.0 |
| TypeScript | 5.9.3 |
| Vite | 7.2.4 |
| Vitest | 5.1.2 |
| happy-dom | 21.0.4 |
| @testing-library/react | 16.3.3 |
| 后端 | FastAPI + uvicorn，`127.0.0.1:8080` |
| 数据库 | SQLite `chenguang.db`（演示数据） |
| 前端 API 基址 | `http://localhost:8080/api/v1`（`VITE_API_BASE`） |
| 测试模式 | `VITE_USE_MOCK=false`（`vitest.config.ts` 固定注入） |

### 3.3 令牌获取方式说明

登录接口要求图形验证码，自动化环境无法识别图片。集成测试使用与 `src/utils/jwt_utils.py` 相同的 HS256 密钥签发令牌（`tests/integration/helpers.ts:makeToken`），从而完整经过后端的令牌校验、用户查询与权限判定链路。验证码本身的可用性与错误验证码拒绝已由 `AUTH-02`、`AUTH-03` 覆盖。生产环境密钥需通过环境变量管理；测试中的默认密钥仅用于本地联调。

---

## 4. 被测对象与改动清单

### 4.1 联调代码改动

| 文件 | 改动 | 原因 |
|---|---|---|
| `src/modules/user/schema.py` | `UserRead` 增加 `is_superuser`、`roles`；`UserWithRolesRead`、`UserMeRead` 同步 | 用户列表接口缺少角色字段，前端页面读取 `user.roles` 会崩溃 |
| `src/modules/role/service.py` | `delete_role` 改为显式清理两张关联表 + Core DELETE + `expunge` | 原实现先 raw delete 再 ORM 删除，触发 `StaleDataError`（HTTP 500） |
| `app/src/services/api/agent.ts` | 新增扁平配置 ↔ 嵌套 `AgentConfig` 双向映射；回滚改 `version_id` | 页面用扁平配置，后端契约为嵌套结构；回滚字段不一致 |
| `app/src/services/api/prompt.ts` | 回滚请求体改为 `{ version_id }` | 与 `docs/api/prompt-api.md` §2.6 对齐 |
| `app/src/services/api/model.ts` | `ProviderRead.api_key` 改为可选 | 后端按契约不回显密钥 |
| `app/src/services/mock/agent.ts`、`mock/prompt.ts` | 回滚方法签名改为 `versionId: number` | 与真实服务保持同一函数签名，避免联合类型退化为 `never` |
| `app/src/pages/agent/Create.tsx` | Agent 类型枚举改为 `conversation` / `analysis` | 与 `docs/api/agent-api.md` 一致 |
| `app/src/pages/agent/Versions.tsx`、`prompt/Versions.tsx` | 回滚传 `versionId` | 同上 |
| `app/src/pages/tool/Create.tsx` | 工具类型枚举改为 `http_api` / `custom_function` / `builtin` | 与 `docs/api/tool-api.md` 一致 |
| `app/vitest.config.ts` | 移除强制 Mock，固定真实 API 基址；测试文件串行执行 | 联调测试需连接真实后端；避免 SQLite 并发写锁 |

### 4.2 测试代码变更

| 变更 | 说明 |
|---|---|
| 删除 `tests/rbac-lib.test.ts` | Mock 常量测试，改由真实权限接口校验 |
| 删除 `tests/rbac-service.test.ts` | Mock 服务契约测试 |
| 删除 `tests/rbac-pages.test.tsx` | Mock 页面交互测试 |
| 删除 `tests/api-client.test.ts` | Mock fetch 传输测试，改由真实 401/403 覆盖 |
| 新增 `tests/integration/helpers.ts` | 令牌签发、HTTP 调用、临时角色/用户构造与清理 |
| 新增 `tests/integration/auth.test.ts` | 认证与 401（7 例） |
| 新增 `tests/integration/rbac.test.ts` | 权限契约与授权判定（23 例） |
| 新增 `tests/integration/business.test.ts` | 业务模块 CRUD（6 例） |
| 新增 `tests/integration/pages.test.tsx` | 系统管理页面（3 例） |

---

## 5. 测试执行

### 5.1 前置条件

```bash
# 1. 启动后端（约 20 秒，启动期会尝试连接 MinIO，失败不影响联调）
.venv\Scripts\python -m uvicorn src.main:app --host 127.0.0.1 --port 8080

# 2. 确认健康检查
curl http://127.0.0.1:8080/health   # {"status":"ok"}
```

### 5.2 命令

```bash
cd app

# 集成测试
npm run test

# 覆盖率
npm run test:coverage

# 生产打包
npx vite build

# 后端单元测试
cd .. && .venv\Scripts\python -m pytest -q
```

### 5.3 实际输出

```text
 ✓ tests/integration/auth.test.ts (7 tests)
 ✓ tests/integration/business.test.ts (6 tests)
 ✓ tests/integration/pages.test.tsx (3 tests)
 ✓ tests/integration/rbac.test.ts (23 tests)

 Test Files  4 passed (4)
      Tests  39 passed (39)
   Duration  11.01s
```

```text
----------------|---------|----------|---------|---------|
File            | % Stmts | % Branch | % Funcs | % Lines |
----------------|---------|----------|---------|---------|
All files       |   76.56 |    57.31 |   67.79 |   80.16 |
 lib/rbac.ts     |   76.00 |    50.00 |   66.66 |   82.60 |
 services/api    |   76.69 |    58.82 |   67.92 |   79.59 |
----------------|---------|----------|---------|---------|
```

```text
✓ 1941 modules transformed.
✓ built in 4.41s
```

```text
136 passed, 2 failed in 41.06s
FAILED test/test_file_uploader.py::test_upload - MinIO 未启动（环境依赖）
FAILED test/test_jwt.py::test_my_token - 测试内硬编码令牌已过期（历史遗留）
```

---

## 6. 详细测试用例

### 6.1 认证链路（`tests/integration/auth.test.ts`，7 例）

| 用例 ID | 用例名称 | 预期结果 | 实际结果 | 状态 |
|---|---|---|---|---|
| AUTH-01 | 健康检查 | `{"status":"ok"}` | 一致 | ✅ |
| AUTH-02 | 获取验证码 | key + base64 图片 | 一致 | ✅ |
| AUTH-03 | 错误验证码登录 | 拒绝且不签发令牌 | 一致 | ✅ |
| AUTH-04 | 未携带令牌 | HTTP 401 | 一致 | ✅ |
| AUTH-05 | 无效令牌 | HTTP 401 | 一致 | ✅ |
| AUTH-06 | 有效令牌 `/users/me` | 200，`permissions` 含 `*` | 一致 | ✅ |
| AUTH-07 | Bearer 头传递 | 200 | 一致 | ✅ |

### 6.2 权限契约与授权判定（`tests/integration/rbac.test.ts`，23 例）

| 用例 ID | 用例名称 | 预期结果 | 状态 |
|---|---|---|---|
| RBAC-01 | 65 条权限、格式合法、9 条通配 | 全部一致 | ✅ |
| RBAC-02 | operator 预置 23 条 | 与 PRD 6.4.4 完全一致 | ✅ |
| RBAC-03 | viewer 预置 18 条 | 9 模块 × list/read | ✅ |
| RBAC-04 | 前端通配匹配 | `agent:*` 覆盖 `agent:read` | ✅ |
| RBAC-05 | 用户列表契约 | 每条含 `roles` 与 `is_superuser` | ✅ |
| RBAC-06 | `apiRbacService.listUsers` | 可直接消费真实响应 | ✅ |
| RBAC-07 | 无角色用户 | `/users/me` 200；`GET /users` 403 且提示 `user:list` | ✅ |
| RBAC-08 | 无权限写操作 | 403 且未创建数据 | ✅ |
| RBAC-09 | 删除内置角色 | 4031 | ✅ |
| RBAC-10 | admin 权限集非全量提交 | 4031 且仍为 65 条 | ✅ |
| RBAC-11 | 非超管分配 admin 角色 | 4035 | ✅ |
| RBAC-12 | 删除内置权限 | 4031 | ✅ |
| RBAC-13 | 自定义权限被引用时删除 | 4031；解除引用后可删除 | ✅ |
| RBAC-14 | 删除自己 | 4032 | ✅ |
| RBAC-15 | 非法权限码（3 种） | 4034 | ✅ |
| RBAC-16 | 仅 `user:create` 携带 `role_ids` | 4035 且未创建 | ✅ |
| RBAC-17 | 收回角色即时生效 | 下一请求 403 | ✅ |
| RBAC-18 | 越权删除他人账号 | 403 | ✅ |
| RBAC-19 | 403 传输层 | `ApiError(403)` + 全局提示 + 令牌保留 | ✅ |
| RBAC-20 | HTTP 401 传输层 | 清除令牌 + `ApiError(401)` | ✅ |
| RBAC-21 | 删除临时角色（缺陷回归） | 200，关联行同步清理 | ✅ |
| RBAC-22 | 用户 CRUD 往返 | 创建/详情/改角色/删除 | ✅ |
| RBAC-23 | 无效令牌创建用户 | 401 且不落库 | ✅ |

### 6.3 业务模块（`tests/integration/business.test.ts`，6 例）

| 用例 ID | 模块 | 验证内容 | 状态 |
|---|---|---|---|
| BIZ-01 | 供应商 + 模型 | CRUD、连接测试、`api_key` 不回显、模型关联 | ✅ |
| BIZ-02 | Prompt | 创建、发布、版本列表、按 `version_id` 回滚、删除 | ✅ |
| BIZ-03 | Prompt | 不存在的版本 → 42002 | ✅ |
| BIZ-04 | 工具 | 创建 `http_api`、启停（enabled/disabled）、测试 | ✅ |
| BIZ-05 | 知识库 | 创建、配置更新、文档列表、检索测试 | ✅ |
| BIZ-06 | Agent | 扁平配置 ↔ 嵌套映射、启停、发布、按 `version_id` 回滚 | ✅ |

### 6.4 页面组件（`tests/integration/pages.test.tsx`，3 例）

| 用例 ID | 用例名称 | 预期结果 | 状态 |
|---|---|---|---|
| UI-01 | 用户管理页 | 渲染真实用户；admin 显示「超管」，zhangsan 显示「运营人员」 | ✅ |
| UI-02 | 角色管理页 | 3 个内置角色；admin 删除按钮禁用 | ✅ |
| UI-03 | 权限管理页 | 渲染内置权限；删除按钮禁用 | ✅ |

---

## 7. PRD 验收标准追踪

| PRD 编号 | 验收内容 | 对应用例 | 结果 |
|---|---|---|---|
| AC-1 | 未登录调用受控接口 → 401 | AUTH-04、AUTH-05、RBAC-20 | ✅ |
| AC-2 | 无角色用户可访问 `/users/me` | RBAC-07 | ✅ |
| AC-3 | 无角色用户 `GET /users` → 403，提示 `user:list` | RBAC-07 | ✅ |
| AC-4 | 无角色用户 `POST /users` → 403 且未创建 | RBAC-08 | ✅ |
| AC-5 | 分配 viewer 后 `GET /users` 成功 | RBAC-17（前置步骤） | ✅ |
| AC-6 | 收回角色后下一请求 403 | RBAC-17 | ✅ |
| AC-7 | 超管全部成功 | AUTH-06 及全部 admin 前置用例 | ✅ |
| AC-8 | `agent:*` 覆盖子权限 | RBAC-04（匹配算法） | ✅ |
| AC-9 | 删除内置 admin 角色 → 4031 | RBAC-09、UI-02 | ✅ |
| AC-10 | 删除内置权限 → 4031 | RBAC-12、UI-03 | ✅ |
| AC-11 | 删除自己 → 4032 | RBAC-14 | ✅ |
| AC-12 | admin 权限非全量提交 → 4031 | RBAC-10 | ✅ |
| AC-13 | `User:Read` / `user-list` → 4034 | RBAC-15 | ✅ |
| AC-14 | 403 不产生写入 | RBAC-08、RBAC-16 | ✅ |
| AC-15 | 仅 `user:create` 携带 `role_ids` → 4035 | RBAC-16 | ✅ |
| AC-16 | 非超管分配 admin 角色 → 4035 | RBAC-11 | ✅ |

---

## 8. 覆盖率明细

| 文件 | 语句 | 分支 | 函数 | 行 | 未覆盖说明 |
|---|---|---|---|---|---|
| `src/services/api/client.ts` | 91.11% | 69.04% | 92.30% | 95.23% | 401 分支中的跳转兜底、非 JSON 响应 |
| `src/services/api/agent.ts` | 82.14% | 50.00% | 85.71% | 88.46% | `updateAgent`/`stopAgent` 的部分映射分支 |
| `src/services/api/prompt.ts` | 66.66% | 50.00% | 62.50% | 66.66% | 更新/删除/版本列表个别分支 |
| `src/services/api/rbac.ts` | 42.85% | 16.66% | 38.88% | 42.85% | 角色/权限写操作多数经由底层 HTTP 断言，未走适配层 |
| `src/lib/rbac.ts` | 76.00% | 50.00% | 66.66% | 82.60% | 模块标签兜底分支 |
| **合计** | **76.56%** | **57.31%** | **67.79%** | **80.16%** | — |

> 覆盖率较 Mock 报告下降，原因是联调测试以 HTTP 黑盒断言为主，部分前端适配分支（如角色/权限写操作）由直接 HTTP 覆盖而非服务层调用。页面组件以真实数据渲染方式验证。

---

## 9. 联调缺陷与修复记录

| 编号 | 模块 | 现象 | 根因 | 处理 | 状态 |
|---|---|---|---|---|---|
| D-01 | 用户列表 | 页面读取 `user.roles` 报错 / 角色列无法显示 | `UserRead` 未包含 `roles`、`is_superuser` | 后端 `UserRead`/`UserWithRolesRead`/`UserMeRead` 补齐字段 | 已修复 |
| D-02 | 角色删除 | 删除自定义角色返回 HTTP 500 | 先 raw delete 关联行，ORM 级联再次删除 → `StaleDataError` | 显式清理两张关联表 + Core DELETE 角色 + `expunge` | 已修复 |
| D-03 | Prompt 回滚 | 回滚请求 422/无效 | 前端发送 `{ version }`，后端要求 `{ version_id }` | 前端服务与版本页改为 `version_id` | 已修复 |
| D-04 | Agent 回滚 | 同上 | 同上 | 同步修复 | 已修复 |
| D-05 | Agent 配置 | 保存后配置丢失，详情字段为空 | 页面使用扁平配置，后端契约为嵌套 `AgentConfig` | `api/agent.ts` 增加双向映射 | 已修复 |
| D-06 | Agent 类型 | 类型值与文档不一致 | 页面使用 `conversational`/`analytical` | 改为 `conversation`/`analysis` | 已修复 |
| D-07 | 工具类型 | 创建类型不在契约枚举内 | 页面使用 `api`/`function`/`database` | 改为 `http_api`/`custom_function`/`builtin` | 已修复 |
| D-08 | 供应商类型 | TS 要求 `api_key`，后端不返回 | 前端类型与契约不符 | `api_key` 改为可选 | 已修复 |
| D-09 | 演示数据 | operator 角色仅 3 条权限 | 存量库早于新种子，增量播种不改已有内置角色 | 对本地演示库执行一次性修复（23 条）；全新库播种即 23 条 | 已修复（数据） |

---

## 10. 已知限制与建议

| 编号 | 限制 | 影响 | 建议 |
|---|---|---|---|
| L-01 | 验证码未自动识别 | 登录接口仅验证「错误验证码被拒绝」，成功登录由签发令牌替代 | 后续引入浏览器 E2E 或后端测试专用开关 |
| L-02 | MinIO 未启动 | 知识库文档上传链路未执行 | 启动 `docker compose -f docker/docker-compose.yaml up -d` 后补充上传用例 |
| L-03 | 对话/统计/系统扩展未实现 | 对应前端页面调用会 404 | 按 PRD 12.2 排期，本期不纳入联调 |
| L-04 | 全量 `tsc -b` 仍失败 | 174 处历史类型错误集中在 `services/mock/*` 等旧模块 | 单独排期清理；本次改动文件 0 错误，`vite build` 通过 |
| L-05 | operator 权限依赖存量库修复 | 旧库需一次性修复，否则仍为 3 条 | 可在 `bootstrap_db.py` 增加一次性检测/修复脚本（需人工确认，避免覆盖自定义） |
| L-06 | 测试直接改写演示库 | 用例创建的角色/用户已自动清理，但失败中断可能残留 | 建议后续使用独立测试库或事务回滚 |

### 10.3 后端测试失败项

| 失败用例 | 原因 | 是否本次引入 |
|---|---|---|
| `test_file_uploader.py::test_upload` | 本机 MinIO 未启动 | 否（环境依赖） |
| `test_jwt.py::test_my_token` | 测试内硬编码令牌过期 | 否（历史遗留） |

> 本次修改相关的 `test_rbac_role.py`（9 例）全部通过。

---

## 11. 复现步骤

```bash
# 1. 启动后端（另开终端）
cd d:\study\first
.venv\Scripts\python -m uvicorn src.main:app --host 127.0.0.1 --port 8080

# 2. 前端集成测试
cd app
npm run test
npm run test:coverage

# 3. 生产打包
npx vite build

# 4. 后端回归
cd ..
.venv\Scripts\python -m pytest -q
```

人工验收路径：

1. 启动前后端后访问 `http://localhost:5173`，使用 `admin / 123456` 登录。
2. 「系统管理 → 用户管理」：确认 admin 显示超管徽标、zhangsan 显示「运营人员」。
3. 「角色管理」：确认 admin/operator/viewer 三个内置角色；admin 删除与赋权按钮禁用。
4. 「权限管理」：确认 65 条权限，内置权限不可删除。
5. 新建用户不选角色，用该账号登录，确认访问用户列表提示「无权限」且不跳转登录。

---

## 12. AI 复核摘要与待确认点

### 12.1 AI 自查记录

| 检查项 | 结果 |
|---|---|
| 事实核验：接口路径、字段、业务码与 `docs/api/*.md` 对照 | ✅ 8 处不一致已修正并复测 |
| 结构核验：报告章节与实测输出一致 | ✅ 39 用例、覆盖率、打包数据均来自实际输出 |
| 可执行性核验：命令可逐条执行 | ✅ 已在当前工作区执行 |
| 后端回归：改动文件相关单测 | ✅ `test_rbac_role.py` 9/9 通过，全量 136 通过 |
| 清理核验：测试创建的角色/用户已清理 | ✅ 演示库仅剩 admin、zhangsan 与 3 个内置角色 |

### 12.2 需人工确认

1. **令牌签发方式**：测试用同密钥直签 JWT，是否接受作为联调测试策略（替代验证码登录）。
2. **operator 存量数据修复**：是否需要把一次性修复固化为脚本（见 L-05）。
3. **历史类型错误**：是否本期一并清理 `services/mock/*` 的 174 处 `tsc` 错误。
4. **报告路径**：`docs/test/frontend/FRONTEND-INTEGRATION-TEST-REPORT.md` 是否符合验收要求。

---

*报告结束。本文档状态为「待人工复核」，用户确认后方可作为验收依据。*
