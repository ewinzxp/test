# RBAC 核心（权限判定基础设施）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立权限判定的公共基础设施，使任意接口只需声明 `require_permission("模块:动作")` 即可获得服务端强制校验，并为 9 个模块提供可复用的权限码与内置数据。

**Architecture:** 新增 `src/core/permissions.py` 承载权限码常量、匹配算法、权限集合依赖与依赖工厂；改造 `src/core/exceptions.py` 使 `code=401` 的业务异常返回真实 HTTP 401；通过 `seed_rbac.py`、`init_data.py` 与一条纯数据 Alembic 迁移完成 65 条权限与 3 个内置角色的播种和存量补齐。

**Tech Stack:** Python 3.13、FastAPI、SQLAlchemy 2.0（async）、Pydantic v2、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（6.4、7.1、7.2、9、12.1）

## Global Constraints

- 不新增数据库表或列（PRD 8.1）。
- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403（PRD 6.4.6）。
- 业务码：`4031` 内置数据保护、`4032` 不能删除自己、`4033` 最后一个超管（本期预留）、`4034` 权限码非法/重复、`4035` 委派越界。
- 权限码格式正则 `^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\*)$`；模块白名单 9 个：`user role permission provider model prompt knowledge tool agent`。
- 超管 `is_superuser=True` 绕过全部判定（不查权限表）。
- 判定必须在业务逻辑之前完成，被拒请求不得产生任何副作用。
- 测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`（项目无 pytest 配置文件）。
- 提交信息为单行中文摘要（CLAUDE.md 规范）。

## Review Focus

1. **两种认证失败路径必须一致**：未携带令牌时 `oauth2_scheme` 直接抛 HTTPException(401)，无效令牌走 `BizException(401)`；改造后两者都必须是 HTTP 401，否则前端跳转行为不一致。
2. **通配符不得跨模块**：持有 `user:*` 的用户不能访问 `agent:read`；`agent:*` 可以访问 `agent:read`。
3. **模块白名单与自定义动作**：`user:export` 允许创建（动作自定义），`foo:list` 拒绝（模块不在白名单），`user:`、`User:Read`、`user-list` 均拒绝。
4. **存量库补齐**：权限表已有 12 条旧码且 users 表非空时，启动补齐必须只增不减，不重置管理员对角色权限的调整。
5. **迁移幂等**：`upgrade head` 在空库与存量库重复执行都不报错、不产生重复行。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/core/permissions.py` | 权限码常量、格式校验、匹配算法、权限集合依赖、依赖工厂 | 新建 |
| `src/core/exceptions.py` | 业务码常量；401 的传输映射 | 修改 |
| `seed_rbac.py` | 独立幂等播种入口，供 `bootstrap_db.py` 每次启动调用 | 新建 |
| `init_data.py` | 复用内置常量播种全新库 | 修改 |
| `bootstrap_db.py` | 每次运行追加幂等补齐步骤 | 修改 |
| `alembic/versions/<rev>_seed_rbac_permissions.py` | 纯数据迁移：存量库一次性补齐 | 新建 |
| `test/test_permissions.py` | 纯函数与常量测试 | 新建 |
| `test/test_permission_deps.py` | 依赖工厂行为测试 | 新建 |
| `test/test_auth_transport.py` | 401 传输测试 | 新建 |
| `test/test_seed_rbac.py` | 播种幂等测试 | 新建 |

---

### Task 1: 权限码常量与格式校验

**Files:**
- Create: `src/core/permissions.py`
- Test: `test/test_permissions.py`

**Interfaces:**
- Consumes: 无
- Produces: `PERMISSION_MODULES: frozenset[str]`、`is_valid_permission_code(code: str) -> bool`

- [ ] **Step 1: 写失败测试**

在 `test/test_permissions.py` 新增 `test_valid_permission_code`：
- 断言 `is_valid_permission_code("user:list")`、`("knowledge:retrieval")`、`("agent:*")` 为 True
- 断言 `("User:Read")`、`("user-list")`、`("")`、`("user:")`、`("foo:list")`、`("*")` 为 False

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permissions.py::test_valid_permission_code -v`
Expected: FAIL（`ModuleNotFoundError` 或 `ImportError: cannot import name`）

- [ ] **Step 3: 实现常量与校验函数**

在 `src/core/permissions.py`：
- `PERMISSION_MODULES` 为含 9 个模块名的 `frozenset`
- `is_valid_permission_code(code: str) -> bool`：先按正则匹配，再要求冒号前的模块在 `PERMISSION_MODULES` 中；空串、`*` 整体须返回 False

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permissions.py::test_valid_permission_code -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/permissions.py test/test_permissions.py
git commit -m "新增权限码常量与格式校验"
```

---

### Task 2: 权限匹配算法

**Files:**
- Modify: `src/core/permissions.py`
- Test: `test/test_permissions.py`

**Interfaces:**
- Consumes: 无
- Produces: `has_permission(codes: set[str], required: str) -> bool`

- [ ] **Step 1: 写失败测试**

在 `test/test_permissions.py` 新增 `test_has_permission`，覆盖：
- 精确命中：`{"user:list"}` + `"user:list"` → True
- 同模块通配：`{"agent:*"}` + `"agent:read"` → True
- 跨模块通配不得放行：`{"user:*"}` + `"agent:read"` → False
- 空集合 → False
- 模块相同但动作不同：`{"user:list"}` + `"user:delete"` → False
- 全局 `*` 不在集合中参与匹配：`{"*"}` + `"user:list"` → False

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permissions.py::test_has_permission -v`
Expected: FAIL（函数不存在）

- [ ] **Step 3: 实现 `has_permission`**

实现要求：精确匹配优先；否则取 `required` 冒号前模块，检查 `f"{module}:*"` 是否在集合中；不做其他通配推导。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permissions.py -v`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/permissions.py test/test_permissions.py
git commit -m "实现权限码匹配算法"
```

---

### Task 3: 内置权限与角色常量

**Files:**
- Modify: `src/core/permissions.py`
- Test: `test/test_permissions.py`

**Interfaces:**
- Consumes: `is_valid_permission_code`
- Produces:
  - `BUILTIN_PERMISSIONS: list[tuple[str, str]]`（65 条 `(code, name)`）
  - `BUILTIN_ROLE_DEFS: dict[str, tuple[str, str]]`（`admin/operator/viewer` → `(name, description)`）
  - `BUILTIN_ROLE_PERMISSIONS: dict[str, list[str]]`（admin 65 条、operator 23 条、viewer 18 条）

- [ ] **Step 1: 写失败测试**

新增 `test_builtin_permission_sets`：
- `len(BUILTIN_PERMISSIONS) == 65`，且所有 code 互不重复、全部通过 `is_valid_permission_code`
- `len(BUILTIN_ROLE_PERMISSIONS["admin"]) == 65`
- `len(BUILTIN_ROLE_PERMISSIONS["operator"]) == 23`
- `len(BUILTIN_ROLE_PERMISSIONS["viewer"]) == 18`
- operator / viewer 的每条码都存在于 65 条之内
- `set(BUILTIN_ROLE_DEFS) == {"admin", "operator", "viewer"}`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permissions.py::test_builtin_permission_sets -v`
Expected: FAIL

- [ ] **Step 3: 按 PRD 6.4.3 / 6.4.4 录入常量**

- 65 条 = 9 个模块的动作码 + 9 条 `模块:*`；逐条照抄 PRD 表格，不得增删
- operator 23 条与 viewer 18 条照抄 PRD 6.4.4

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permissions.py -v`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/permissions.py test/test_permissions.py
git commit -m "录入 65 条内置权限与 3 个内置角色预设"
```

---

### Task 4: 认证失败返回真实 HTTP 401

**Files:**
- Modify: `src/core/exceptions.py`
- Test: `test/test_auth_transport.py`

**Interfaces:**
- Consumes: 现有 `BizException`、`register_exception_handlers(app)`
- Produces: 业务码常量 `ERROR_CODE_401=401`、`ERROR_CODE_403=403`、`ERROR_CODE_BUILTIN_PROTECTED=4031`、`ERROR_CODE_SELF_DELETE=4032`、`ERROR_CODE_LAST_SUPERUSER=4033`、`ERROR_CODE_INVALID_PERMISSION=4034`、`ERROR_CODE_DELEGATION_DENIED=4035`

- [ ] **Step 1: 写失败测试**

在 `test/test_auth_transport.py` 新增 `test_biz_401_returns_http_401`：
- 用 FastAPI 构造最小应用，调用 `register_exception_handlers(app)`，注册一个抛出 `BizException(code=401, message="未登录或 token 已过期")` 的路由
- 用 `TestClient` 请求该路由，断言 `response.status_code == 401`，且 JSON 的 `code == 401`

同时新增 `test_biz_403_returns_http_200`：
- 同样的最小应用，路由抛 `BizException(code=403, ...)`，断言 `status_code == 200` 且 `json["code"] == 403`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_auth_transport.py -v`
Expected: 第一个测试 FAIL（实际 200，期望 401）

- [ ] **Step 3: 修改异常处理器**

在 `register_exception_handlers` 的 `BizException` 处理器中：当 `exc.code == 401` 时返回 `status_code=401`，其余保持 200。同时补充上述 7 个错误码常量。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_auth_transport.py -v`
Expected: 两个测试均 PASS

- [ ] **Step 5: 回归既有测试**

Run: `pytest test/ -v`
Expected: 原有测试不因 401 改造而失败

- [ ] **Step 6: 提交**

```bash
git add src/core/exceptions.py test/test_auth_transport.py
git commit -m "认证失败统一返回 HTTP 401"
```

---

### Task 5: 当前用户权限集合依赖

**Files:**
- Modify: `src/core/permissions.py`
- Test: `test/test_permission_deps.py`

**Interfaces:**
- Consumes: `get_current_user`、`get_db`（`src/core/deps.py`）、`User`、`Role`、`Permission`、`user_roles`、`role_permissions`
- Produces:
  - `fetch_user_permission_codes(db: AsyncSession, user_id: int) -> set[str]`：一次 JOIN 查询返回并集
  - `get_current_permission_codes(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> set[str]`：FastAPI 依赖；超管返回 `{"*"}`

- [ ] **Step 1: 写失败测试**

在 `test/test_permission_deps.py` 新增三个测试：
- `test_fetch_codes_joins_roles_and_permissions`：用内存 SQLite（`sqlite+aiosqlite://`）建表，插入 1 用户 + 2 角色 + 3 权限（其中一条两角色共有），断言结果恰为去重后的 2 条
- `test_permission_changes_take_effect_immediately`：第一次调用得到一个集合；随后直接修改该角色的权限关联；再次调用断言得到更新后的集合（对应 PRD G5 / AC-6，证明每次请求都重新查库，不缓存到令牌）
- `test_get_current_permission_codes_superuser_returns_star`：用依赖覆盖（`app.dependency_overrides`）把 `get_current_user` 替身为 `is_superuser=True` 的 User 对象，请求一个只依赖该依赖的最小路由，断言返回 `{"*"}`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_deps.py -v`
Expected: FAIL（导入失败）

- [ ] **Step 3: 实现两个函数**

- `fetch_user_permission_codes`：`select(Permission.code).join(role_permissions,...).join(user_roles,...).where(user_roles.c.user_id == user_id)`，返回 `set(...)`；不得依赖 ORM 惰性加载
- `get_current_permission_codes`：超管直接返回 `{"*"}`，否则调用 `fetch_user_permission_codes(db, user.id)`

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permission_deps.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/permissions.py test/test_permission_deps.py
git commit -m "新增当前用户权限集合依赖"
```

---

### Task 6: `require_permission` 依赖工厂

**Files:**
- Modify: `src/core/permissions.py`
- Test: `test/test_permission_deps.py`

**Interfaces:**
- Consumes: `get_current_user`、`get_current_permission_codes`、`has_permission`、`BizException`
- Produces: `require_permission(code: str) -> Callable[[User, set[str]], User]`，返回的依赖在被调用时返回 `User`

- [ ] **Step 1: 写失败测试**

新增三个测试，均用最小 FastAPI 应用 + `dependency_overrides`：
- `test_require_permission_allows`：覆盖 `get_current_permission_codes` 返回 `{"user:list"}`，路由用 `Depends(require_permission("user:list"))`，断言 200
- `test_require_permission_denies_with_code_403`：覆盖为 `{"user:read"}`，断言 HTTP 200 且 `json["code"] == 403`，`message` 含 `user:list`
- `test_require_permission_superuser_bypass`：覆盖 `get_current_user` 返回超管且权限集合为 `set()`，断言 200

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_permission_deps.py -v -k require_permission`
Expected: FAIL

- [ ] **Step 3: 实现依赖工厂**

`require_permission(code)` 内部定义的依赖同时依赖 `get_current_user` 与 `get_current_permission_codes`；超管直接放行；否则调用 `has_permission`，失败抛 `BizException(code=403, message=f"无权限执行此操作，需要权限：{code}")`。被拒时不得调用任何业务函数。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_permission_deps.py -v`
Expected: 全部 PASS

- [ ] **Step 5: 提交**

```bash
git add src/core/permissions.py test/test_permission_deps.py
git commit -m "新增接口权限校验依赖工厂"
```

---

### Task 7: 幂等播种与启动补齐

**Files:**
- Create: `seed_rbac.py`
- Modify: `init_data.py`（`seed_auth` 复用内置常量）
- Modify: `bootstrap_db.py`（每次运行后调用 `seed_rbac.py`）
- Test: `test/test_seed_rbac.py`

**Interfaces:**
- Consumes: `BUILTIN_PERMISSIONS`、`BUILTIN_ROLE_DEFS`、`BUILTIN_ROLE_PERMISSIONS`、`PermissionRepository`、`RoleRepository`、`get_db`
- Produces:
  - `seed_rbac.py: async def seed_all(db) -> tuple[int, int]` 返回 `(新增权限数, 新增角色数)`
  - `seed_rbac.py: async def main() -> int` 供命令行直接执行

- [ ] **Step 1: 写失败测试**

在 `test/test_seed_rbac.py` 新增：
- `test_seed_is_idempotent`：内存库连续调用 `seed_all(db)` 两次，第一次返回 `(65, 3)`，第二次返回 `(0, 0)`；权限总数始终 65，角色总数始终 3
- `test_seed_preserves_existing_role_permissions`：先手工给 operator 只留 1 条权限，再执行一次 `seed_all`，断言 operator 仍是 1 条（不被重置）
- `test_admin_gets_all_permissions`：执行后 admin 的权限数为 65

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_seed_rbac.py -v`
Expected: FAIL（`seed_rbac` 不存在）

- [ ] **Step 3: 实现播种**

- 权限：按 `code` 判重，只插入缺失项（`PermissionRepository.get_by_code` 逐个检查或一次性取全量 code 集合）
- 角色：按 `code` 判重创建；新建时按预设绑定权限
- admin：每次执行都确保拥有全部 65 条（仅补齐，不移除）
- operator / viewer：**仅创建时**绑定预设；已存在则完全不动
- `init_data.py` 删除原 12 条硬编码列表，改为调用同一组函数，保证新库与存量库结果一致

- [ ] **Step 4: 接入 `bootstrap_db.py`**

在 `main()` 返回前（所有分支）执行一次 `run("seed_rbac.py")`，失败则视为初始化失败并返回非 0。注意 `build_fresh` 分支已有 `init_data.py`，重复执行必须幂等。

- [ ] **Step 5: 运行测试与真实库验证**

Run: `pytest test/test_seed_rbac.py -v`
Expected: PASS
Run: `.venv\Scripts\python.exe bootstrap_db.py`（连续执行两次）
Expected: 两次均成功；第二次输出新增权限 0、新增角色 0；现有角色权限不变

- [ ] **Step 6: 提交**

```bash
git add seed_rbac.py init_data.py bootstrap_db.py test/test_seed_rbac.py
git commit -m "新增 RBAC 幂等播种与启动补齐"
```

---

### Task 8: 存量库数据迁移

**Files:**
- Create: `alembic/versions/<rev>_seed_rbac_permissions.py`（用 `alembic revision -m "seed rbac permissions"` 生成后填写）
- Test: 手工验证（Alembic 迁移按项目惯例不写单测）

**Interfaces:**
- Consumes: `BUILTIN_PERMISSIONS`、`BUILTIN_ROLE_DEFS`、`BUILTIN_ROLE_PERMISSIONS`
- Produces: 一个不修改表结构的 `upgrade()` / `downgrade()`

- [ ] **Step 1: 生成迁移骨架**

Run: `.venv\Scripts\python.exe -m alembic revision -m "seed rbac permissions"`
Expected: 在 `alembic/versions/` 下生成新文件

- [ ] **Step 2: 编写 `upgrade()`**

按 `op.get_bind()` 取连接，执行幂等插入：缺失的 65 条权限按 code 补齐；缺失的内置角色按 code 创建并按预设绑定；admin 补齐全部映射。全部使用「不存在才插入」语义，重复执行安全。

- [ ] **Step 3: 编写 `downgrade()`**

仅删除 65 条内置权限中「未被任何非内置角色引用」的部分，并删除 3 个内置角色及其关联；不得删除自定义权限或自定义角色。

- [ ] **Step 4: 验证迁移**

Run: `.venv\Scripts\python.exe -m alembic upgrade head`（连续两次）
Expected: 两次均无错误，权限表无重复
Run: `.venv\Scripts\python.exe -m alembic downgrade -1` 后再 `upgrade head`
Expected: 往返后数据与迁移前一致（内置角色/权限存在，自定义数据保留）

- [ ] **Step 5: 提交**

```bash
git add alembic/versions/
git commit -m "新增 RBAC 内置权限数据迁移"
```

---

## 交付边界

- 本计划**不**给任何业务接口挂载权限，也不修改用户/角色/权限模块的业务规则——那是 user / role / permission / 各业务模块计划的内容。
- 完成的标志：`pytest test/ -v` 全绿，`bootstrap_db.py` 可重复执行，`alembic upgrade head` 可在空库与存量库上安全执行。
