# 前端配合实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 前端在 RBAC 落地后正确响应 403（提示「无权限」、不跳登录）、创建用户时可选角色，并让 Mock 权限码与后端 65 条权限码表一致。

**Architecture:** 在 `apiClient` 中把业务码 403 转成专用异常并广播事件；新增一个轻量全局提示组件挂载在 `App`；扩展现有用户创建对话框；修正 Mock 数据。项目暂无前端测试运行器（CLAUDE.md），验证依赖 `npm run lint`、`npm run build` 与手动步骤。

**Tech Stack:** React 19、TypeScript（strict）、Vite 7、Shadcn UI

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（7.5、8.4、AC-3/AC-4）

## Global Constraints

- TypeScript 严格模式：`strict`、`noUnusedLocals`、`noUnusedParameters` 均为 true。
- 401：保留现有「清 token + 跳转 `/login`」逻辑（后端已统一返回 HTTP 401）。
- 403：提示「无权限」并展示后端 message，**不得**跳转登录页。
- 组件 PascalCase、单文件一组件；服务文件导出单例；路径别名 `@/` → `app/src/`。
- 本期不做菜单/路由/按钮级权限显隐（PRD 11）。
- 提交为单行中文摘要。

## Review Focus

1. **403 不跳登录**：403 只能提示，不能清 token，也不能改 `window.location`。
2. **401 仍跳登录**：改造不能吞掉现有 401 分支。
3. **列表页的 403**：列表页现有 `catch (err) { console.error(err) }`，用户看不到任何提示——必须由全局提示兜底。
4. **未选角色创建**：角色多选留空时请求体不得携带 `role_ids`（或携带空数组，二者语义一致），不能导致 `4035`。
5. **Mock 一致性**：Mock 数据里不能再出现后端不存在的码（`agent:use`、`conversation:read` 等）。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `app/src/services/api/client.ts` | 403 转 `ForbiddenError` 并广播事件 | 修改 |
| `app/src/components/ForbiddenNotice.tsx` | 全局「无权限」提示条 | 新建 |
| `app/src/App.tsx` | 挂载提示组件 | 修改 |
| `app/src/services/api/system.ts` | `createUser` 支持 `role_ids` | 修改 |
| `app/src/pages/system/Users.tsx` | 创建用户对话框增加角色多选 | 修改 |
| `app/src/services/mock/data/system.ts` | 权限码与后端对齐 | 修改 |

---

### Task 1: apiClient 处理 403

**Files:**
- Modify: `app/src/services/api/client.ts`

**Interfaces:**
- Consumes: 现有 `handleResponse`
- Produces: `export class ForbiddenError extends Error`（含只读 `code = 403`）；事件名 `app:forbidden`，`detail` 为 message 字符串

- [ ] **Step 1: 实现**

在 `handleResponse` 中，业务码判断之前增加：`json.code === 403` 时
1. `window.dispatchEvent(new CustomEvent('app:forbidden', { detail: json.message }))`
2. `throw new ForbiddenError(json.message || '无权限')`

401 分支（`res.status === 401`）保持原样，必须排在 403 判断之前或与之互不影响。

- [ ] **Step 2: 验证**

Run: `cd app; npm run lint`
Expected: 无新增错误

- [ ] **Step 3: 提交**

```bash
git add app/src/services/api/client.ts
git commit -m "API 客户端识别无权限响应并广播提示事件"
```

---

### Task 2: 全局无权限提示

**Files:**
- Create: `app/src/components/ForbiddenNotice.tsx`
- Modify: `app/src/App.tsx`

**Interfaces:**
- Consumes: 事件 `app:forbidden`
- Produces: 默认导出组件 `<ForbiddenNotice />`

- [ ] **Step 1: 实现组件**

- `useEffect` 监听 `app:forbidden`，读取 `event.detail` 作为文案
- 显示固定在页面顶部的提示条，文案前缀「无权限：」，3 秒后自动隐藏
- 组件卸载时移除监听；不得使用 alert

- [ ] **Step 2: 挂载**

在 `App.tsx` 的根渲染中挂载一次（与路由同级），确保所有页面共享。

- [ ] **Step 3: 验证**

Run: `cd app; npm run lint; npm run build`
Expected: 均通过
手动验证：起前端与后端，用无权限账号触发一次 403 接口，观察顶部提示出现且页面未跳转

- [ ] **Step 4: 提交**

```bash
git add app/src/components/ForbiddenNotice.tsx app/src/App.tsx
git commit -m "新增全局无权限提示"
```

---

### Task 3: 创建用户支持选择角色

**Files:**
- Modify: `app/src/services/api/system.ts`
- Modify: `app/src/pages/system/Users.tsx`

**Interfaces:**
- Consumes: `apiSystemService.getRoles()`、后端 `POST /users` 的可选字段 `role_ids`
- Produces: `apiSystemService.createUser(data: { username: string; email: string; password: string; role_ids?: number[] })`

- [ ] **Step 1: 扩展服务签名**

`createUser` 的参数类型增加可选 `role_ids?: number[]`，透传给 `apiClient.post('/users', data)`。

- [ ] **Step 2: 扩展创建对话框**

在 `CreateUserDialog` 中：
- 打开时（`open` 变为 true）调用一次 `apiSystemService.getRoles()` 加载角色列表；Mock 模式下跳过（或使用 mock 角色）
- 表单增加「角色（可选）」多选，样式复用现有 checkbox 列表写法（参考 `AssignRolesDialog`）
- 提交时：选了角色才带 `role_ids`；未选不带该字段
- 错误信息继续用现有 `setError` 展示（4035 的 message 会显示在表单下方）

- [ ] **Step 3: 验证**

Run: `cd app; npm run lint; npm run build`
手动验证：
1. 管理员创建用户并勾选 `viewer` → 新用户登录后 `GET /users` 返回 200
2. 管理员创建用户不勾选角色 → 新用户 `GET /users` 返回 403 且页面顶部出现提示

- [ ] **Step 4: 提交**

```bash
git add app/src/services/api/system.ts app/src/pages/system/Users.tsx
git commit -m "创建用户支持选择角色"
```

---

### Task 4: Mock 权限码对齐

**Files:**
- Modify: `app/src/services/mock/data/system.ts`

**Interfaces:**
- Consumes: 后端 65 条权限码（PRD 6.4.3）
- Produces: 无

- [ ] **Step 1: 替换权限码**

把 Mock 角色/API Key 中的 `agent:use`、`conversation:read` 等后端不存在的码，替换为 PRD 6.4.3 表内最接近的码（如 `agent:run`、`agent:read`）。

- [ ] **Step 2: 全局检查**

在 `app/src` 中搜索权限码字面量，确认不存在表外的码（`conversation:*` 相关 Mock 若属于未实现模块，可保留但需在注释中标注属于未来模块）。

- [ ] **Step 3: 验证**

Run: `cd app; npm run lint; npm run build`
Expected: 均通过

- [ ] **Step 4: 提交**

```bash
git add app/src/services/mock/data/system.ts
git commit -m "Mock 权限码与后端权限表对齐"
```

---

## 交付边界

- 菜单、按钮、路由级权限显隐不在本期（PRD 11）。
- 不引入新的 UI 库或测试运行器。
