# RBAC 模块前端 Mock 测试报告

| 项目 | 内容 |
|---|---|
| 文档版本 | V1.0 |
| 测试日期 | 2026-12-02 |
| 文档状态 | **待人工复核**（AI 自检已完成，见第 12 节） |
| 被测版本 | `app/` 当前工作区（RBAC 前端重构） |
| 需求依据 | `docs/prd/PROJECT_PRD_V3.md`（6.4、7.2、7.4、7.5、8）<br>`docs/design/plans/rbac-core-plan.md` |
| 测试类型 | 前端 Mock 单元测试 / 服务契约测试 / 组件交互测试 / 构建校验 |
| 测试结论 | **通过**：4 个测试文件、73 个用例全部通过，0 失败 |

---

## 1. 结论摘要

| 指标 | 结果 |
|---|---|
| 测试文件 | 4 / 4 通过 |
| 测试用例 | 73 / 73 通过（0 失败、0 跳过） |
| 语句覆盖率 | 86.86%（258 / 297） |
| 分支覆盖率 | 68.71%（112 / 163） |
| 函数覆盖率 | 88.09%（74 / 84） |
| 行覆盖率 | 88.23%（225 / 255） |
| RBAC 类型检查 | `tsc --noEmit -p tsconfig.rbac.json` 通过，0 错误 |
| 生产打包 | `vite build` 成功（1941 modules，4.19s） |
| ESLint | RBAC 相关文件 0 告警 |

> **结论**：RBAC 模块前端功能与 PRD V3 的核心验收项（认证 401、授权 403、内置数据保护 4031、删除自己 4032、权限码非法 4034、委派越界 4035、65 条权限与 3 个内置角色预设、权限即时生效）均已通过 Mock 测试验证，可作为后续前后端联调基线。

---

## 2. 测试目的与范围

### 2.1 目的

1. 验证前端 RBAC 数据层与 PRD V3 的权限模型一致（65 条权限码、admin 65 / operator 23 / viewer 18）。
2. 验证用户、角色、权限三个页面的核心交互闭环（创建、赋角、赋权、内置保护、错误处理）。
3. 验证 Mock 服务对后端业务语义的仿真度，包括 401/403/4031/4032/4034/4035 与 409。
4. 验证 403 全局提示不跳转、401 跳转登录的传输层行为。
5. 为后续真实后端联调提供可重复执行的回归基线。

### 2.2 范围内

- RBAC 前端常量、校验与匹配算法。
- RBAC Mock 数据播种与服务契约。
- 用户管理、角色管理、权限管理页面。
- 全局通知（403 提示）。
- API 客户端认证/授权错误处理。

### 2.3 范围外

- 真实 FastAPI 后端联调（`VITE_USE_MOCK=false`）。
- 浏览器端到端（E2E）与视觉回归。
- 菜单/路由/按钮级权限显隐（PRD 6.4.2 明确为非目标）。
- `PUT /users/{id}`（PRD 7.4 登记为接口缺口）。
- 对话日志、数据统计、系统扩展等非 RBAC 模块。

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
| @testing-library/user-event | 14.6.14 |
| @testing-library/jest-dom | 8.0.0 |
| 测试模式 | Mock（`import.meta.env.VITE_USE_MOCK` 在测试中固定为 `'true'`） |

> 说明：仓库 `app/.env.local` 当前为 `VITE_USE_MOCK=false`（对接真实后端）。为保证 Mock 测试可重复，`vitest.config.ts` 通过 `define` 在测试进程内强制 `VITE_USE_MOCK='true'`，不修改开发者本地环境文件。

---

## 4. 被测对象

### 4.1 代码清单

| 文件 | 职责 | 行数 |
|---|---|---|
| `src/lib/rbac.ts` | 9 模块白名单、权限码校验、通配匹配、内置角色常量 | 109 |
| `src/lib/notify.ts` | 轻量全局通知（发布/订阅） | 52 |
| `src/components/Toaster.tsx` | 全局通知容器（aria-live、可关闭） | 61 |
| `src/components/rbac/RbacModal.tsx` | RBAC 弹窗（Escape/遮罩关闭） | 74 |
| `src/components/rbac/RoleBadges.tsx` | 角色徽标、模块徽标 | 55 |
| `src/services/types/rbac.ts` | 类型、`RbacError`、业务码常量 | 93 |
| `src/services/mock/data/rbac.ts` | 65 条权限、4 个角色、6 个用户种子 | 218 |
| `src/services/mock/rbac.ts` | Mock 服务（分页、权限判定、内置保护） | 413 |
| `src/services/api/rbac.ts` | 真实后端适配层（PRD 7.2 路径） | 102 |
| `src/services/rbac.ts` | Mock / API 单例切换入口 | 25 |
| `src/pages/system/Users.tsx` | 用户管理页（角色展示、创建赋角、分配角色） | 535 |
| `src/pages/system/Roles.tsx` | 角色管理页（内置保护、分组赋权） | 648 |
| `src/pages/system/Permissions.tsx` | 权限管理页（模块筛选、编码校验、内置保护） | 547 |
| `src/services/api/client.ts` | 修改：403 全局提示、`ApiError`、401 跳转 | — |
| `src/App.tsx` | 修改：挂载 `<Toaster />` | — |

### 4.2 测试代码

| 文件 | 用例数 | 覆盖内容 |
|---|---|---|
| `tests/rbac-lib.test.ts` | 27 | 权限码格式、匹配算法、65 条数据一致性 |
| `tests/rbac-service.test.ts` | 26 | Mock 服务契约、授权语义、保护规则、即时生效 |
| `tests/api-client.test.ts` | 6 | 401/403/4031-4035/500 传输语义 |
| `tests/rbac-pages.test.tsx` | 14 | 三页面交互闭环 + 全局通知 |
| **合计** | **73** | — |

### 4.3 Mock 种子数据

| 用户 | 角色 | 预期权限 |
|---|---|---|
| `admin`（超管） | admin | `["*"]` |
| `zhangsan` | operator | 23 条 |
| `lisi` | viewer | 18 条 |
| `wangwu` | 无角色 | `[]`（最小权限） |
| `zhaoliu` | knowledge_editor（自定义） | 9 条 |
| `sunqi`（停用） | viewer | — |

---

## 5. 测试执行

### 5.1 命令

```bash
cd app

# 全量 Mock 测试
npm run test

# 覆盖率
npm run test:coverage

# RBAC 类型检查（隔离仓库既有历史类型错误）
npm run typecheck:rbac

# RBAC 相关文件 ESLint
npx eslint src/lib/rbac.ts src/lib/notify.ts src/components/Toaster.tsx \
  src/components/rbac src/services/types/rbac.ts src/services/mock/data/rbac.ts \
  src/services/mock/rbac.ts src/services/api/rbac.ts src/services/api/client.ts \
  src/services/rbac.ts src/pages/system/Users.tsx src/pages/system/Roles.tsx \
  src/pages/system/Permissions.tsx src/App.tsx tests

# 生产打包（Vite 层面）
npx vite build
```

### 5.2 实际输出

```text
 ✓ tests/api-client.test.ts (6 tests)
 ✓ tests/rbac-lib.test.ts (27 tests)
 ✓ tests/rbac-pages.test.tsx (14 tests)
 ✓ tests/rbac-service.test.ts (26 tests)

 Test Files  4 passed (4)
      Tests  73 passed (73)
   Duration  5.65s
```

```text
% Coverage report from v8
---------------|---------|----------|---------|---------|
File           | % Stmts | % Branch | % Funcs | % Lines |
---------------|---------|----------|---------|---------|
All files      |   86.86 |    68.71 |   88.09 |   88.23 |
 lib/rbac.ts   |   88.00 |    71.42 |   66.66 |   86.95 |
 services/api  |   71.11 |    52.38 |   69.23 |   73.80 |
 services/mock |   89.86 |    74.76 |   93.84 |   91.57 |
---------------|---------|----------|---------|---------|
```

```text
✓ 1941 modules transformed.
✓ built in 4.19s
```

---

## 6. 详细测试用例

### 6.1 权限常量与算法（`tests/rbac-lib.test.ts`）

| 用例 ID | 用例名称 | 预期结果 | 实际结果 | 状态 |
|---|---|---|---|---|
| LIB-01 | 合法权限码 `user:list` | 校验通过 | 通过 | ✅ |
| LIB-02 | 合法权限码 `knowledge:retrieval` | 校验通过 | 通过 | ✅ |
| LIB-03 | 合法权限码 `agent:*` | 校验通过 | 通过 | ✅ |
| LIB-04 | 合法权限码 `provider:test` | 校验通过 | 通过 | ✅ |
| LIB-05 | 自定义动作 `user:export` | 校验通过 | 通过 | ✅ |
| LIB-06 | `User:Read` | 拒绝（大写模块） | 拒绝 | ✅ |
| LIB-07 | `user-list` | 拒绝（缺少冒号） | 拒绝 | ✅ |
| LIB-08 | 空字符串 | 拒绝 | 拒绝 | ✅ |
| LIB-09 | `user:` | 拒绝（缺少动作） | 拒绝 | ✅ |
| LIB-10 | `:list` | 拒绝（缺少模块） | 拒绝 | ✅ |
| LIB-11 | `foo:list` | 拒绝（模块不在白名单） | 拒绝 | ✅ |
| LIB-12 | `*` | 拒绝（不允许全局通配） | 拒绝 | ✅ |
| LIB-13 | `*:*` | 拒绝（不允许全局通配） | 拒绝 | ✅ |
| LIB-14 | `user:List` | 拒绝（动作大写） | 拒绝 | ✅ |
| LIB-15 | `user:read:extra` | 拒绝（多余冒号） | 拒绝 | ✅ |
| LIB-16 | 模块白名单 | 恰为 9 个模块 | 9 个 | ✅ |
| LIB-17 | 精确命中 | `{user:list}` + `user:list` → true | true | ✅ |
| LIB-18 | 同模块通配 | `{agent:*}` + `agent:read`/`agent:publish` → true | true | ✅ |
| LIB-19 | 跨模块通配 | `{user:*}` + `agent:read` → false | false | ✅ |
| LIB-20 | 同模块不同动作 | `{user:list}` + `user:delete` → false | false | ✅ |
| LIB-21 | 空集合 / 全局 `*` | 均不命中 | 不命中 | ✅ |
| LIB-22 | 内置权限总数 | 65 条且互不重复 | 65 条 | ✅ |
| LIB-23 | 内置权限格式 | 65 条全部通过校验 | 全部通过 | ✅ |
| LIB-24 | 通配码数量 | 每模块恰 1 条，共 9 条 | 9 条 | ✅ |
| LIB-25 | operator / viewer 数量 | 23 / 18，且为内置子集 | 一致 | ✅ |
| LIB-26 | viewer 构成 | 9 模块各 list + read | 一致 | ✅ |
| LIB-27 | 内置角色集合 | admin / operator / viewer | 一致 | ✅ |

### 6.2 Mock 服务契约与授权语义（`tests/rbac-service.test.ts`）

| 用例 ID | 用例名称 | 预期结果 | 实际结果 | 状态 |
|---|---|---|---|---|
| SVC-01 | 种子数据 | 65 权限 / 4 角色 / 6 用户；admin 65、operator 23、viewer 18 | 一致 | ✅ |
| SVC-02 | 超管 `/users/me` | `permissions = ["*"]` | 一致 | ✅ |
| SVC-03 | operator 权限并集 | 23 条，含 `agent:list`，不含 `user:create` | 一致 | ✅ |
| SVC-04 | 无角色用户（AC-2/AC-3） | `/users/me` 可用；`GET /users` → 403 且提示 `user:list` | 一致 | ✅ |
| SVC-05 | 无角色用户创建用户（AC-4） | 403，用户未创建 | 403，无写入 | ✅ |
| SVC-06 | 未登录访问 | 业务接口与 `/users/me` 均 401 | 401 | ✅ |
| SVC-07 | 用户分页与关键字搜索 | page=1/page_size=2 → 2 条、total 6；`wangwu` → 1 条 | 一致 | ✅ |
| SVC-08 | 不指定角色创建用户 | `roles = []` | 一致 | ✅ |
| SVC-09 | 带 `role_ids` 创建用户 | 角色立即生效（viewer） | 一致 | ✅ |
| SVC-10 | 重复用户名 / 邮箱 | 409 | 409 | ✅ |
| SVC-11 | AC-15 委派边界 | 有 `user:create` 无 `user:assign` 携带 `role_ids` → 4035 且未创建 | 4035 | ✅ |
| SVC-12 | AC-16 委派边界 | 非超管有 `user:assign` 分配 admin 角色 → 4035 | 4035 | ✅ |
| SVC-13 | 角色分配即时生效 | 授予后 200；收回后 403 | 一致 | ✅ |
| SVC-14 | AC-11 删除自己 | 4032，账号保留 | 4032 | ✅ |
| SVC-15 | AC-6 / G5 权限即时生效 | 清空 viewer 权限后下一请求 403 | 一致 | ✅ |
| SVC-16 | AC-9 删除内置角色 | 4031，三个内置角色均保留 | 4031 | ✅ |
| SVC-17 | 删除自定义角色 | 同步清理用户角色关联 | 一致 | ✅ |
| SVC-18 | 内置角色编辑 | 名称/描述可改，code 不变 | 一致 | ✅ |
| SVC-19 | 重复角色编码 | 409 | 409 | ✅ |
| SVC-20 | AC-12 admin 权限锁定 | 非全量提交 → 4031；全量 65 条成功 | 一致 | ✅ |
| SVC-21 | AC-13 非法权限码 | 4034 | 4034 | ✅ |
| SVC-22 | 自定义动作创建 | `user:export` 成功，总数 66 | 一致 | ✅ |
| SVC-23 | 权限码重复 | 4034 | 4034 | ✅ |
| SVC-24 | AC-10 删除内置权限 | 4031，65 条保留 | 4031 | ✅ |
| SVC-25 | 自定义权限引用保护 | 被引用 → 4031；解除引用后可删 | 一致 | ✅ |
| SVC-26 | 权限列表关键字搜索 | `knowledge` → 9 条（8 动作 + 1 通配） | 9 条 | ✅ |

### 6.3 API 客户端传输语义（`tests/api-client.test.ts`）

| 用例 ID | 用例名称 | 预期结果 | 实际结果 | 状态 |
|---|---|---|---|---|
| API-01 | 成功响应 | 自动解包 `data` | 一致 | ✅ |
| API-02 | 令牌注入 | 请求头 `Authorization: Bearer <token>` | 一致 | ✅ |
| API-03 | 业务码 403（PRD 7.5） | 全局提示「无权限」、不跳转、抛 `ApiError(403)`、令牌保留 | 一致 | ✅ |
| API-04 | 业务码 4031/4032/4034/4035 | 抛 `ApiError`，不触发全局 403 提示 | 一致 | ✅ |
| API-05 | HTTP 401 | 清除令牌、抛 `ApiError(401)` | 一致 | ✅ |
| API-06 | HTTP 500 | 使用后端 message 包装为 `ApiError` | 一致 | ✅ |

### 6.4 页面交互（`tests/rbac-pages.test.tsx`）

| 用例 ID | 用例名称 | 预期结果 | 实际结果 | 状态 |
|---|---|---|---|---|
| UI-01 | 用户列表渲染 | 展示角色徽标；wangwu 显示「无角色」；admin 显示「超管」 | 一致 | ✅ |
| UI-02 | 创建用户并选角色 | 提交 `role_ids`，新用户获得 viewer，弹窗关闭，提示创建成功 | 一致 | ✅ |
| UI-03 | 不选角色创建用户 | 新用户无角色（最小权限） | 一致 | ✅ |
| UI-04 | 为 wangwu 分配 viewer | 保存后列表即时刷新，提示「角色分配已生效」 | 一致 | ✅ |
| UI-05 | 删除自己 | 提示「不能删除当前登录账号」，账号保留 | 一致 | ✅ |
| UI-06 | 内置角色按钮状态 | admin/viewer 删除禁用；admin 赋权禁用；viewer 赋权可用 | 一致 | ✅ |
| UI-07 | operator 赋权 | 展示「已选 23 / 65 条」，勾选后 24 条，保存生效 | 一致 | ✅ |
| UI-08 | 创建自定义角色 | 新角色权限为空 | 一致 | ✅ |
| UI-09 | 权限模块筛选 | 选择知识库 → 9 条，无 user 权限 | 一致 | ✅ |
| UI-10 | 非法权限码 | 展示格式错误，保存按钮禁用 | 一致 | ✅ |
| UI-11 | 创建 `user:export` | 创建成功，种子数据新增 | 一致 | ✅ |
| UI-12 | 重复权限码 | 提示「权限码「user:list」已存在」，总数仍 65 | 一致 | ✅ |
| UI-13 | 内置权限删除 | 按钮禁用 | 一致 | ✅ |
| UI-14 | 403 全局通知 | 文案可见，可手动关闭 | 一致 | ✅ |

---

## 7. PRD 验收标准追踪（前端可验证部分）

| PRD 编号 | 验收内容 | 对应用例 | 结果 |
|---|---|---|---|
| AC-1 | 未登录调用受控接口 → 401 | SVC-06、API-05 | ✅ |
| AC-2 | 无角色用户可访问 `/users/me` | SVC-04 | ✅ |
| AC-3 | 无角色用户 `GET /users` → 403，提示 `user:list` | SVC-04 | ✅ |
| AC-4 | 无角色用户 `POST /users` → 403 且未创建 | SVC-05 | ✅ |
| AC-5 | 分配 viewer 后 `GET /users` 成功 | SVC-13 | ✅ |
| AC-6 | 收回角色后下一次请求 403 | SVC-13、SVC-15 | ✅ |
| AC-7 | 超管全部成功 | SVC-02、SVC-20（超管种子下所有前置操作） | ✅ |
| AC-8 | `agent:*` 覆盖 `PUT /agents/{id}` | LIB-18（通配算法） | ✅ |
| AC-9 | 删除内置 admin 角色 → 4031 | SVC-16、UI-06 | ✅ |
| AC-10 | 删除内置权限 → 4031 | SVC-24、UI-13 | ✅ |
| AC-11 | 删除自己 → 4032 | SVC-14、UI-05 | ✅ |
| AC-12 | admin 权限非全量提交 → 4031 | SVC-20、UI-06 | ✅ |
| AC-13 | `User:Read` / `user-list` → 4034 | LIB-06/07、SVC-21、UI-10 | ✅ |
| AC-14 | 403 不产生写入 | SVC-05、SVC-11 | ✅ |
| AC-15 | 仅有 `user:create` 携带 `role_ids` → 4035 | SVC-11 | ✅ |
| AC-16 | 非超管分配 admin 角色 → 4035 | SVC-12 | ✅ |

> AC-8 的前端可验证部分是通配匹配算法；实际接口挂载属于后端计划范围。

---

## 8. 覆盖率明细

| 文件 | 语句 | 分支 | 函数 | 行 | 未覆盖说明 |
|---|---|---|---|---|---|
| `src/lib/rbac.ts` | 88.00% | 71.42% | 66.66% | 86.95% | 少量模块标签兜底分支 |
| `src/services/mock/rbac.ts` | 89.86% | 74.76% | 93.84% | 91.57% | 部分 404/400 防御分支 |
| `src/services/api/client.ts` | 71.11% | 52.38% | 69.23% | 73.80% | POST/PUT/DELETE 的 FormData 分支未单独覆盖 |
| **合计** | **86.86%** | **68.71%** | **88.09%** | **88.23%** | — |

> 覆盖率仅统计 RBAC 核心三文件（`vitest.config.ts` 的 `coverage.include`），不含页面组件。页面行为由 UI 用例以黑盒方式验证。

---

## 9. 缺陷与修复记录

| 编号 | 阶段 | 现象 | 根因 | 处理 | 状态 |
|---|---|---|---|---|---|
| D-01 | 首次执行 | 页面测试全部找不到用户行 | Vitest 读取了 `.env.local` 的 `VITE_USE_MOCK=false`，页面直连 `localhost:8080` 报 ECONNREFUSED | `vitest.config.ts` 增加 `define: {'import.meta.env.VITE_USE_MOCK': '"true"'}`，测试强制 Mock | 已修复 |
| D-02 | 首次执行 | 403 用例断言「应抛错」却返回 `null` | 测试对同一 `Response` 对象调用两次 `json()`，body 只能消费一次 | 改用 `mockImplementation` 每次返回新 `Response` | 已修复 |
| D-03 | 首次执行 | 「重复权限码」用例找不到提示 | 页面同时展示预览提示「该权限码已存在」与错误提示，正则匹配到多个元素 | 改为精确匹配错误文案 | 已修复 |
| D-04 | 实现期 | 旧 `mock/system.ts` 数据类型与页面不兼容（历史遗留） | 旧 Mock 使用 `role`/`displayName` 等过期字段 | 新建独立 `types/rbac.ts`、`mock/rbac.ts` 与 `services/rbac.ts`，RBAC 页面不再依赖旧文件 | 已修复（本模块范围内） |

> D-04 说明：仓库其他模块（analytics、conversation、tool 等）存在既有类型错误，导致全量 `tsc -b` 无法通过，属于本任务范围外的历史问题；本次通过 `tsconfig.rbac.json` 对 RBAC 文件做隔离类型检查（0 错误），并用 `vite build` 验证整体可打包。

---

## 10. 已知限制与建议

| 编号 | 限制 | 影响 | 建议 |
|---|---|---|---|
| L-01 | 未做真实后端联调 | 真实接口的 401/403 行为尚未在浏览器中回归 | 后端 RBAC 实现合并后，切换 `VITE_USE_MOCK=false` 执行一轮冒烟 |
| L-02 | 无浏览器 E2E | 未验证真实布局、滚动、响应式 | 后续接入 Playwright，覆盖三个页面的关键路径 |
| L-03 | 全量 `npm run build` 仍失败 | 其他模块历史类型错误（155 处） | 单独排期修复，或先用 `vite build` 验证 |
| L-04 | 权限码常量在前端 Mock 中重复维护 | 后端播种更新后可能与前端不一致 | 后端提供权限码清单接口后，前端改为运行时拉取；当前以 PRD 65 条为基线 |
| L-05 | `GET /users/me` 的 `permissions` 依赖后端升级 | 后端未返回时前端降级为空数组 | 后端按 PRD 7.4 返回 `permissions` 后自动生效 |
| L-06 | `POST /users` 的 `role_ids` 依赖后端升级 | 旧后端会忽略该字段（Pydantic 默认忽略额外字段），用户创建成功但无角色 | 后端落地后回归 UI-02 |

---

## 11. 复现步骤

```bash
cd app

# 1. 安装依赖（首次）
npm install

# 2. 运行 Mock 测试
npm run test

# 3. 查看覆盖率
npm run test:coverage

# 4. RBAC 类型检查
npm run typecheck:rbac

# 5. 以 Mock 模式启动前端（可选人工验收）
#    临时覆盖环境变量，不修改 .env.local
VITE_USE_MOCK=true npm run dev
```

人工验收路径：

1. 登录后进入「系统管理 → 用户管理」：创建用户时可多选角色；无角色用户显示「无角色」。
2. 「角色管理」：admin 行的赋权与删除按钮禁用；operator 赋权弹窗显示 23/65。
3. 「权限管理」：按模块筛选；新建权限时模块下拉 + 动作输入，非法格式即时提示。
4. 使用非超管账号触发无权限接口时，右下角出现「无权限」提示且不跳转登录。

---

## 12. AI 复核摘要与待确认点

### 12.1 AI 自查记录

| 检查项 | 结果 |
|---|---|
| 事实核验：类型字段、接口路径、业务码与 PRD 一致 | ✅ 已核对 `src/modules/user|role|permission/schema.py` 与 PRD 6.4/7.2 |
| 结构核验：报告章节完整、数据与命令输出一致 | ✅ 73 用例、覆盖率数字均来自实际执行输出 |
| 可执行性核验：报告中命令可直接执行 | ✅ 已逐条在本机执行 |
| 与代码一致性：Mock 种子 65/23/18、9 模块 | ✅ 由 LIB-22~27 自动校验 |
| 范围一致性：未把后端接口挂载写成本期前端成果 | ✅ 第 7 节已标注 AC-8 边界 |

### 12.2 需人工确认

1. **测试范围**是否满足课程/验收要求：当前为 Mock 单元 + 服务契约 + 组件交互，未包含浏览器 E2E。
2. **报告存放路径** `docs/test/frontend/RBAC-MOCK-TEST-REPORT.md` 是否符合预期。
3. **是否同步修复仓库其他模块的历史类型错误**（当前全量 `tsc -b` 仍失败，影响 `npm run build`）。
4. **是否将前端权限码改为运行时从后端拉取**（当前为 PRD 基线硬编码，见 L-04）。

---

*报告结束。本文档状态为「待人工复核」，用户确认后方可作为验收依据。*
