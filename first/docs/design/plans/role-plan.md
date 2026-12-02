# 角色模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 角色接口全部纳入权限校验；内置角色不可删除、不可改编码、`admin` 的权限集合固定为全量；删除角色时显式清理关联表，避免 SQLite 外键未启用导致的孤儿数据。

**Architecture:** 在 `src/modules/role` 内扩展 Service 与 API；内置角色判定复用 `BUILTIN_ROLE_DEFS`；关联清理使用显式 `DELETE` 语句，不依赖外键 CASCADE。

**Tech Stack:** Python 3.13、FastAPI、SQLAlchemy 2.0（async）、Pydantic v2、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（6.4.4、6.4.7、7.2、8）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- `4031` = 内置数据保护（删除内置角色、修改 `admin` 权限集合、使用保留编码创建角色）。
- 内置角色：`admin`、`operator`、`viewer`；`admin` 权限集合锁定全量；三者的 `code` 均不可改，`name` / `description` 可改（PRD 6.4.4）。
- 角色接口权限码：`role:list / role:read / role:create / role:update / role:delete / role:assign`。
- 项目使用 SQLite 且未启用外键，删除角色必须在应用层清理 `user_roles`、`role_permissions`。
- 不新增表或列；测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **删除内置角色**：`admin`、`operator`、`viewer` 三个编码都必须拒绝删除，而不只是 `admin`。
2. **删角色后的用户状态**：被删角色的用户下一次请求必须立即按新权限判定，且 `user_roles` 中不得残留孤儿行。
3. **修改 admin 的权限集合**：无论提交全量、空集还是子集，都必须返回 `4031` 且不落库（PRD AC-12）。
4. **operator / viewer 的权限仍可改**：内置保护不能误伤这两个角色的权限编辑。
5. **保留编码**：创建角色时使用 `admin/operator/viewer` 作为 code 必须被拒绝（`4031`），防止绕过内置保护造出同义角色。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/role/service.py` | 删除保护与关联清理、admin 权限锁定、保留编码校验 | 修改 |
| `src/modules/role/api.py` | 挂载权限依赖 | 修改 |
| `test/test_role_rbac.py` | 角色模块行为测试 | 新建 |

---

### Task 1: 内置角色删除保护与关联清理

**Files:**
- Modify: `src/modules/role/service.py`
- Test: `test/test_role_rbac.py`

**Interfaces:**
- Consumes: `BUILTIN_ROLE_DEFS`（来自 `src/core/permissions.py`）、`user_roles`、`role_permissions`（来自 `src/modules/role/model.py`）、`BizException`
- Produces: `RoleService.delete_role(role_id: int) -> None`（签名不变，行为增强）

- [ ] **Step 1: 写失败测试**

在 `test/test_role_rbac.py` 新增（内存 SQLite + 真实 Service）：
- `test_delete_builtin_role_denied`：对 `admin`、`operator`、`viewer` 三个内置角色分别调用删除，断言每次 `code == 4031` 且角色仍存在
- `test_delete_custom_role_cleans_relations`：创建自定义角色并挂到某用户，删除后断言 `user_roles`、`role_permissions` 中该 role_id 的行数为 0
- `test_delete_missing_role_raises_404`：删除不存在的 ID，断言沿用现有「角色不存在」异常

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_role_rbac.py -v`
Expected: FAIL（内置角色当前会被直接删除）

- [ ] **Step 3: 实现**

- `delete_role` 先 `get_role`，取到角色后判断 `role.code in BUILTIN_ROLE_DEFS` → `BizException(code=4031, message=f"内置角色 {role.code} 不允许删除")`
- 通过后按顺序：删除 `role_permissions` 中该 role_id 的行 → 删除 `user_roles` 中该 role_id 的行 → 删除角色本身；全部使用 `sqlalchemy.delete` 语句，在同一事务内

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_role_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/role/service.py test/test_role_rbac.py
git commit -m "内置角色禁止删除并清理关联数据"
```

---

### Task 2: admin 角色权限集合锁定

**Files:**
- Modify: `src/modules/role/service.py`
- Test: `test/test_role_rbac.py`

**Interfaces:**
- Consumes: `BizException`、`BUILTIN_ROLE_DEFS`
- Produces: `RoleService.assign_permissions(role_id: int, permission_ids: list[int]) -> Role`（签名不变，行为增强）

- [ ] **Step 1: 写失败测试**

- `test_assign_permissions_to_admin_denied`：对 `admin` 角色提交任意权限 ID 列表（空、子集、全量各一次），断言每次 `code == 4031`，且角色的权限数保持 65
- `test_assign_permissions_to_operator_allowed`：对 `operator` 提交 2 个权限 ID，断言成功且权限数变为 2

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_role_rbac.py -k assign_permissions -v`
Expected: FAIL（当前会替换 admin 的权限）

- [ ] **Step 3: 实现**

`assign_permissions` 在 `get_role` 之后、任何写入之前判断：`role.code == "admin"` → `BizException(code=4031, message="内置角色 admin 的权限集合不允许修改")`。其他角色逻辑不变。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_role_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/role/service.py test/test_role_rbac.py
git commit -m "锁定内置 admin 角色的权限集合"
```

---

### Task 3: 保留编码校验与只读编码回归

**Files:**
- Modify: `src/modules/role/service.py`
- Test: `test/test_role_rbac.py`

**Interfaces:**
- Consumes: `BUILTIN_ROLE_DEFS`、`RoleRepository.get_by_code`
- Produces: `RoleService.create_role(data: RoleCreate) -> Role`（签名不变，行为增强）

- [ ] **Step 1: 写失败测试**

- `test_create_role_with_reserved_code_denied`：用 `code="admin"` 创建，断言 `code == 4031`
- `test_update_role_cannot_change_code`：`RoleUpdate` 不含 `code` 字段，调用更新后断言角色 `code` 未变（回归锁定 PRD 6.4.4）

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_role_rbac.py -k reserved_code -v`
Expected: 第一个测试 FAIL（当前会创建或抛出唯一约束错误，而非 4031）

- [ ] **Step 3: 实现**

`create_role` 在查重之前判断 `data.code in BUILTIN_ROLE_DEFS` → `BizException(code=4031, message="角色编码为系统保留，不可创建")`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_role_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/role/service.py test/test_role_rbac.py
git commit -m "保留内置角色编码并锁定编码不可修改"
```

---

### Task 4: 角色接口挂载权限校验

**Files:**
- Modify: `src/modules/role/api.py`
- Test: `test/test_role_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

- `test_roles_list_requires_role_list`：权限集合 `{"role:read"}`，请求 `GET /api/v1/roles/`，断言 HTTP 200 且 `code == 403`
- `test_roles_list_allowed`：权限集合 `{"role:list"}`，断言 `code == 200`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_role_rbac.py -k roles_list -v`
Expected: FAIL

- [ ] **Step 3: 挂载依赖**

按 PRD 7.2：`GET /roles`、`GET /roles/search` → `role:list`；`GET /roles/{id}` → `role:read`；`POST /roles` → `role:create`；`PUT /roles/{id}` → `role:update`；`DELETE /roles/{id}` → `role:delete`；`PUT /roles/{id}/permissions` → `role:assign`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_role_rbac.py -v`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/role/api.py test/test_role_rbac.py
git commit -m "角色接口挂载 RBAC 权限校验"
```

---

## 交付边界

- 不修改 `RoleUpdate` 的字段集合（已无 `code`）。
- 内置角色的 `name` / `description` 仍允许修改，不做保护。
