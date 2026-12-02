# 用户模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用户接口全部纳入登录与权限校验，支持创建用户时绑定角色、返回当前用户的有效权限、禁止删除自己，并保证内置 `admin` 角色的分配仅限超管。

**Architecture:** 在 `src/modules/user` 内扩展 Schema、Service 与 API；权限判定复用 `require_permission` 与 `get_current_permission_codes`；`/users/me` 改为返回本人有效权限码。

**Tech Stack:** Python 3.13、FastAPI、SQLAlchemy 2.0（async）、Pydantic v2、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（6.2、6.4.5、7.2、7.4、8）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403（PRD 6.4.6）。
- 业务码：`4032` 不能删除自己、`4035` 委派越界；角色不存在沿用现有 `30002`。
- 用户接口权限码：`user:create / user:list / user:read / user:assign / user:delete`；`GET /users/me` 只需登录。
- 创建用户携带 `role_ids` 时必须同时具备 `user:create` 与 `user:assign`，否则 `4035`，**不得静默忽略**（PRD 6.4.5）。
- 分配或撤销内置 `admin` 角色仅限超管（PRD 6.4.5）。
- 不新增表或列；`POST /users` 的新增字段必须可选以保持兼容。
- 测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **`role_ids` 为空的语义**：传 `[]` 表示「不绑定任何角色」，与不传等价；不得因 `role_ids=[]` 触发 `4035`。
2. **`/users/me` 的路由顺序**：`/me` 必须继续排在 `/{user_id}` 之前，否则会被当成 user_id 解析。
3. **超管判定**：超管既不需要 `user:assign` 也能带角色创建用户，也能分配 `admin` 角色；普通用户即使持有 `user:assign` 也不行。
4. **撤权即生效**：给用户改角色后，其下一个请求就按新权限判定（由核心依赖每次查询保证，不要在 JWT 里缓存）。
5. **自删边界**：判断用当前登录用户 ID 与路径 ID 比较；删除他人不受影响。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/user/schema.py` | `UserCreate` 增加 `role_ids`；新增 `UserMeRead` | 修改 |
| `src/modules/user/service.py` | 创建时绑定角色与 `4035` 校验；赋角时 `admin` 保护 | 修改 |
| `src/modules/user/api.py` | 挂载权限依赖、`/me` 返回权限、自删保护 | 修改 |
| `test/test_user_rbac.py` | 用户模块 RBAC 行为测试 | 新建 |

---

### Task 1: 创建用户支持绑定角色

**Files:**
- Modify: `src/modules/user/schema.py`
- Modify: `src/modules/user/service.py`
- Test: `test/test_user_rbac.py`

**Interfaces:**
- Consumes: `require_permission`、`get_current_permission_codes`、`has_permission`、`RoleRepository.get_by_ids`、`BizException`
- Produces: `UserService.create_user(data: UserCreate, actor: User, actor_codes: set[str]) -> User`

- [ ] **Step 1: 写失败测试**

在 `test/test_user_rbac.py` 新增（内存 SQLite 建表 + 真实 Service）：
- `test_create_user_with_role_ids_binds_roles`：构造 actor 为超管，`role_ids=[operator_id]`，断言返回用户 `roles` 含该角色
- `test_create_user_with_role_ids_requires_user_assign`：actor 非超管、`actor_codes={"user:create"}`，断言抛 `BizException` 且 `code == 4035`，且用户未被写入
- `test_create_user_with_empty_role_ids_skips_check`：actor 只有 `user:create`、`role_ids=[]`，断言创建成功且无角色

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_rbac.py -v`
Expected: FAIL（`create_user` 签名不接受新参数）

- [ ] **Step 3: 修改 Schema 与 Service**

- `UserCreate` 增加可选字段 `role_ids: list[int] | None = None`
- `create_user` 增加 `actor` 与 `actor_codes` 参数；当 `data.role_ids` 非空且 actor 非超管且 `has_permission(actor_codes, "user:assign")` 为假时抛 `BizException(code=4035, message="创建用户并分配角色需要 user:assign 权限")`
- 绑定角色前用 `RoleRepository.get_by_ids` 校验数量一致，否则沿用 `30002`
- 原有用户名/邮箱重复校验保持在最前，且发生在写入前

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_user_rbac.py -v`
Expected: 三个测试 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/user/schema.py src/modules/user/service.py test/test_user_rbac.py
git commit -m "创建用户支持绑定角色并校验分配权限"
```

---

### Task 2: 用户接口挂载权限校验

**Files:**
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_rbac.py`

**Interfaces:**
- Consumes: `require_permission(...)`（返回 `User`）、`get_current_permission_codes`（返回 `set[str]`）
- Produces: 无新增对外接口；处理函数改为接收当前用户

- [ ] **Step 1: 写失败测试**

新增两个接口级测试（`TestClient` + 覆盖 `get_current_user` / `get_current_permission_codes` / `get_db`）：
- `test_list_users_requires_user_list`：权限集合为 `{"user:read"}`，请求 `GET /api/v1/users/search`，断言 HTTP 200 且 `code == 403`，message 含 `user:list`
- `test_list_users_allowed_with_permission`：权限集合为 `{"user:list"}`，断言 `code == 200`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_rbac.py -k "list_users" -v`
Expected: 两个测试均 FAIL（当前接口不校验权限，`test_list_users_requires_user_list` 会返回 200 数据）

- [ ] **Step 3: 挂载依赖**

按 PRD 7.2 逐个替换：
- `POST /users` → `user:create`，并注入 `actor: User`、`actor_codes: set[str]`，传给 `create_user`
- `GET /users`、`GET /users/search` → `user:list`
- `GET /users/{id}`、`GET /users/{id}/roles` → `user:read`
- `PUT /users/{id}/roles` → `user:assign`
- `DELETE /users/{id}` → `user:delete`
- `GET /users/me` 保持 `get_current_user`，不加权限码

要求：权限依赖放在 `Depends` 中，处理函数不重复做权限判断。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_user_rbac.py -v`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/user/api.py test/test_user_rbac.py
git commit -m "用户接口挂载 RBAC 权限校验"
```

---

### Task 3: 内置 admin 角色的分配保护

**Files:**
- Modify: `src/modules/user/service.py`
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_rbac.py`

**Interfaces:**
- Consumes: `Role.code`、`BizException`
- Produces: `UserService.assign_roles(user_id: int, role_ids: list[int], actor: User) -> User`

- [ ] **Step 1: 写失败测试**

- `test_assign_admin_role_requires_superuser`：非超管 actor 给用户分配含 `admin` 的角色列表，断言 `code == 4035` 且用户角色未改变
- `test_assign_admin_role_by_superuser_allowed`：超管执行，断言成功
- `test_revoke_admin_role_requires_superuser`：用户原本有 `admin` 角色，非超管提交不含 admin 的列表，断言 `4035`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_rbac.py -k admin_role -v`
Expected: FAIL

- [ ] **Step 3: 实现保护**

在 `assign_roles` 中：取「变更前角色 code 集合」与「变更后角色 code 集合」的并集，若含 `admin` 且 `actor.is_superuser` 为假 → `BizException(code=4035, message="只有超级管理员可以分配 admin 角色")`。通过后执行原有的整体替换逻辑。

- [ ] **Step 4: 更新 API 传入 actor**

`PUT /users/{id}/roles` 的处理函数增加 `actor: User = Depends(require_permission("user:assign"))`，调用时传入。

- [ ] **Step 5: 运行测试确认通过**

Run: `pytest test/test_user_rbac.py -v`
Expected: 全部 PASS

- [ ] **Step 6: 提交**

```bash
git add src/modules/user/service.py src/modules/user/api.py test/test_user_rbac.py
git commit -m "限制内置 admin 角色的分配权限"
```

---

### Task 4: `/users/me` 返回有效权限

**Files:**
- Modify: `src/modules/user/schema.py`（新增 `UserMeRead`）
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_rbac.py`

**Interfaces:**
- Consumes: `get_current_permission_codes`
- Produces: `UserMeRead(id: int, username: str, email: str, is_active: bool, permissions: list[str])`

- [ ] **Step 1: 写失败测试**

- `test_me_returns_permission_codes`：权限集合覆盖为 `{"user:list", "agent:*"}`，请求 `/api/v1/users/me`，断言 `data["permissions"]` 排序后等于 `["agent:*", "user:list"]`
- `test_me_superuser_returns_star`：覆盖权限集合为 `{"*"}`，断言 `permissions == ["*"]`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_rbac.py -k me_returns -v`
Expected: FAIL（响应无 `permissions` 字段）

- [ ] **Step 3: 实现**

- 新增 `UserMeRead`（`from_attributes=True`），`permissions` 默认空列表
- `/users/me` 增加 `codes: set[str] = Depends(get_current_permission_codes)`，组装响应时 `sorted(codes)` 赋给 `permissions`
- 响应模型改为 `ResponseSchema[UserMeRead]`

- [ ] **Step 4: 回归**

Run: `pytest test/ -v`
Expected: 全部 PASS；既有前端调用的字段仍存在

- [ ] **Step 5: 提交**

```bash
git add src/modules/user/schema.py src/modules/user/api.py test/test_user_rbac.py
git commit -m "用户信息接口返回有效权限码"
```

---

### Task 5: 禁止删除自己

**Files:**
- Modify: `src/modules/user/api.py`
- Test: `test/test_user_rbac.py`

**Interfaces:**
- Consumes: `require_permission("user:delete")` 返回的当前用户
- Produces: 无

- [ ] **Step 1: 写失败测试**

- `test_delete_self_denied`：当前用户 ID 为 1，请求 `DELETE /api/v1/users/1`，断言 `code == 4032` 且用户仍存在
- `test_delete_other_allowed`：删除 ID 为 2 的用户，断言成功

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_user_rbac.py -k delete_self -v`
Expected: FAIL（当前会把自己删掉）

- [ ] **Step 3: 实现**

`DELETE /users/{user_id}` 处理函数取 `current_user: User = Depends(require_permission("user:delete"))`；当 `user_id == current_user.id` 时抛 `BizException(code=4032, message="不能删除当前登录账号")`，且在任何删除动作之前判断。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_user_rbac.py -v`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/user/api.py test/test_user_rbac.py
git commit -m "禁止用户删除自己的账号"
```

---

## 交付边界

- 不实现 `PUT /users/{id}`（修改资料/重置密码/启停用）——PRD 7.4 已登记为缺口，业务码 `4033` 随之延期。
- 前端用户创建对话框的角色多选在 frontend 计划中实现。
