# 权限模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 权限码的创建受格式与模块白名单约束；65 条内置权限不可删除；自定义权限被角色引用时不可删除；权限接口全部纳入权限校验。

**Architecture:** 在 `src/modules/permission` 内增加创建校验与删除保护；内置判定复用 `BUILTIN_PERMISSIONS` 与 `is_valid_permission_code`；引用检查在 Repository 层用一次 `COUNT` 查询完成。

**Tech Stack:** Python 3.13、FastAPI、SQLAlchemy 2.0（async）、Pydantic v2、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（6.4.3、6.4.7、7.2、AC-10、AC-13）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- `4031` = 内置数据保护；`4034` = 权限码格式非法、模块不在白名单或权限码重复。
- 权限码格式 `^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\*)$`；模块白名单 9 个；动作允许自定义。
- 权限接口权限码：`permission:list / permission:read / permission:create / permission:update / permission:delete`。
- 不新增表或列；测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **内置码删除**：65 条内置码中的任何一条都必须拒绝删除，包括 `模块:*` 通配码。
2. **自定义码被引用**：任何角色（包括 `operator`、自定义角色）引用时都拒绝删除，提示先解除引用。
3. **自定义码未被引用**：允许删除，且删除后角色权限不受影响。
4. **格式边界**：`user:export`（自定义动作）允许；`foo:list`（模块不在白名单）、`user:`、`User:Read`、`user-list`、空串拒绝；`*` 单独出现拒绝。
5. **重复码**：创建已存在的 code 返回 `4034`，而不是数据库唯一约束抛出的 500。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/permission/service.py` | 创建校验、删除保护 | 修改 |
| `src/modules/permission/repository.py` | 新增 `is_referenced(permission_id) -> bool` | 修改 |
| `src/modules/permission/api.py` | 挂载权限依赖 | 修改 |
| `test/test_permission_rbac.py` | 权限模块行为测试 | 新建 |

---

### Task 1: 权限码创建校验

**Files:**
- Modify: `src/modules/permission/service.py`
- Test: `test/test_permission_rbac.py`

**Interfaces:**
- Consumes: `is_valid_permission_code`、`BUILTIN_PERMISSIONS`、`PermissionRepository.get_by_code`
- Produces: `PermissionService.create_permission(data: PermissionCreate) -> Permission`（签名不变，行为增强）

- [ ] **Step 1: 写失败测试**

在 `test/test_permission_rbac.py` 新增（内存 SQLite + 真实 Service）：
- `test_create_permission_rejects_invalid_format`：`code` 依次取 `"User:Read"`、`"user-list"`、`"user:"`、`"foo:list"`、`""`、`"*"`，断言每次 `code == 4034`
- `test_create_permission_allows_custom_action`：`code="user:export"`，断言创建成功
- `test_create_permission_rejects_duplicate`：先创建 `user:export`，再次创建同名，断言 `code == 4034` 而非 500

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_rbac.py -v`
Expected: FAIL（当前无校验，非法码会写入）

- [ ] **Step 3: 实现**

`create_permission` 顺序：
1. `is_valid_permission_code(data.code)` 为假 → `BizException(code=4034, message="权限码格式不合法")`
2. `get_by_code(data.code)` 命中 → `BizException(code=4034, message="权限码已存在")`
3. 再执行原有创建逻辑

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permission_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/permission/service.py test/test_permission_rbac.py
git commit -m "权限码创建增加格式与重复校验"
```

---

### Task 2: 权限删除保护

**Files:**
- Modify: `src/modules/permission/repository.py`
- Modify: `src/modules/permission/service.py`
- Test: `test/test_permission_rbac.py`

**Interfaces:**
- Consumes: `BUILTIN_PERMISSIONS`、`role_permissions`（来自 `src/modules/role/model.py`）
- Produces: `PermissionRepository.is_referenced(permission_id: int) -> bool`

- [ ] **Step 1: 写失败测试**

- `test_delete_builtin_permission_denied`：分别删除 `user:list`、`agent:*` 两条内置码，断言 `code == 4031` 且权限仍存在
- `test_delete_referenced_custom_permission_denied`：创建自定义码并挂到某角色，删除时断言 `code == 4031`
- `test_delete_unreferenced_custom_permission_allowed`：创建未挂角色的自定义码，删除成功
- `test_delete_missing_permission_raises_404`：删除不存在 ID，断言资源不存在异常

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_rbac.py -k delete -v`
Expected: FAIL（当前直接删除）

- [ ] **Step 3: 实现**

- Repository 新增 `is_referenced`：`select count(*) from role_permissions where role_id...` 实际为按 `permission_id` 计数，返回 `count > 0`
- Service 的 `delete_permission`：先 `get_permission`（不存在 → 404）；再判断 `permission.code in 内置码集合` → `4031`；再判断 `is_referenced` → `BizException(code=4031, message="该权限正被角色引用，请先解除引用")`；最后执行删除

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permission_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/permission/repository.py src/modules/permission/service.py test/test_permission_rbac.py
git commit -m "内置与被引用权限禁止删除"
```

---

### Task 3: 权限接口挂载 RBAC

**Files:**
- Modify: `src/modules/permission/api.py`
- Test: `test/test_permission_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

- `test_permissions_list_requires_permission_list`：权限集合 `{"user:list"}`，请求 `GET /api/v1/permissions/`，断言 `code == 403`
- `test_permissions_list_allowed`：权限集合 `{"permission:list"}`，断言 `code == 200`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_rbac.py -k permissions_list -v`
Expected: FAIL

- [ ] **Step 3: 挂载依赖**

按 PRD 7.2：`GET /permissions`、`GET /permissions/search` → `permission:list`；`GET /permissions/{id}` → `permission:read`；`POST` → `permission:create`；`PUT` → `permission:update`；`DELETE` → `permission:delete`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permission_rbac.py -v`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/permission/api.py test/test_permission_rbac.py
git commit -m "权限接口挂载 RBAC 权限校验"
```

---

## 交付边界

- `PermissionUpdate` 不含 `code` 字段，修改接口不存在改码路径；补一条回归测试锁定该行为即可，不改 Schema。
- 不实现权限分组、批量删除。
