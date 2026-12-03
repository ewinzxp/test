# RBAC 后端单元测试报告

| 项目 | 内容 |
|---|---|
| 测试对象 | RBAC 授权体系后端实现（`src/modules/rbac/` 及用户/角色/权限/业务模块改造） |
| 测试框架 | pytest 9.0.2 + pytest-asyncio 1.3.0 |
| 数据库 | SQLite（内存库用于单测；`chenguang.db` 用于迁移/播种验证） |
| 测试日期 | 2026-12-03 |
| 执行人 | Claude（AI 自动执行） |
| 文档状态 | **待审**（AI 复核完成，待用户人工复核） |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.4 / 7.2 / 8；`docs/design/plans/*.md` |

---

## 1. 测试范围与策略

本期 RBAC 后端实现包含以下部分，均纳入测试：

1. **权限码常量与匹配算法**：65 条内置权限码、9 个模块白名单、`模块:动作` 正则、`模块:*` 通配匹配。
2. **FastAPI 依赖层**：`get_current_permission_codes`、`require_permission`、超管绕过、401/403 传输语义。
3. **幂等播种**：`seed_all` 连续执行、admin 全量补齐、operator/viewer 预设保留。
4. **用户模块**：创建时绑定角色、`4035` 委派校验、admin 角色分配保护、`/users/me` 返回权限、禁止自删。
5. **角色模块**：内置角色删除保护、关联表显式清理、admin 权限集合锁定、保留编码。
6. **权限模块**：权限码格式/重复校验、内置码删除保护、被引用保护。
7. **业务模块接口挂载**：provider / model / prompt / tool / agent / knowledge 共 6 个模块、72 个受控接口逐条验证。
8. **接口覆盖自检**：解析 `src.main.app` 依赖树，确认除公开接口外全部挂载权限依赖。

测试策略：

- **纯函数测试**：不依赖数据库，验证常量与匹配算法。
- **Service 测试**：使用独立的内存 SQLite（`sqlite+aiosqlite:///:memory:` + `StaticPool`），真实执行 ORM 与事务。
- **API 测试**：使用 FastAPI `TestClient`，通过 `dependency_overrides` 隔离数据库与权限集合，验证依赖挂载与响应码。
- **真实库验证**：在项目 `chenguang.db` 上执行 Alembic 数据迁移与 `seed_rbac.py`，验证幂等与数据结果。

---

## 2. 测试文件清单

| 测试文件 | 用例数 | 覆盖内容 |
|---|---:|---|
| `test/test_rbac_permissions.py` | 19 | 权限码格式校验、通配匹配、65/23/18 条常量完整性 |
| `test/test_rbac_auth_transport.py` | 3 | 业务码 401 → HTTP 401；403 与 403x → HTTP 200 |
| `test/test_rbac_deps.py` | 7 | 权限并集 JOIN、去重、权限变更即时生效、依赖放行/拒绝/超管绕过、无令牌 401 |
| `test/test_rbac_seed.py` | 5 | 播种幂等、admin 全量、operator/viewer 预设、已有权限不被重置 |
| `test/test_rbac_user.py` | 12 | 创建用户绑定角色、`4035`、空 `role_ids`、admin 角色保护、`/me` 权限、禁止自删 |
| `test/test_rbac_role.py` | 9 | 内置角色删除保护、关联清理、admin 权限锁定、保留编码、编码不可改 |
| `test/test_rbac_permission.py` | 10 | 非法/重复权限码、内置码/被引用码删除保护、未引用删除、更新不可改码 |
| `test/test_rbac_module_api.py` | 60 | 6 个业务模块 51 条拒绝用例 + 6 条通配放行 + AC-8 + 无副作用断言 |
| `test/test_rbac_route_coverage.py` | 4 | 72 个受控接口覆盖、公开接口无权限依赖、`/users/me` 仅登录 |
| **合计** | **129** | |

---

## 3. 执行结果

```text
$ .venv/Scripts/python.exe -m pytest test/test_rbac_*.py -q
129 passed in 7.34s
```

### 3.1 结果摘要

| 指标 | 数值 |
|---|---:|
| 用例总数 | 129 |
| 通过 | 129 |
| 失败 | 0 |
| 跳过 | 0 |
| 通过率 | 100% |

### 3.2 关键用例说明

| 需求编号 | 验证方式 | 结果 |
|---|---|---|
| G1 / AC-1 | `test_require_permission_without_token_returns_http_401`、`test_biz_401_returns_http_401` | ✅ |
| G2 | `test_all_business_routes_have_permission_or_are_public`、`test_protected_route_count_matches_prd`（72 条） | ✅ |
| G3 / AC-14 | `test_denied_request_does_not_call_business_logic`：被拒请求不进入业务方法 | ✅ |
| G4 / AC-15 | `test_create_user_with_role_ids_requires_user_assign`（`4035` 且未落库） | ✅ |
| G5 / AC-6 | `test_permission_changes_take_effect_immediately`：删关联后下一次查询立即变化 | ✅ |
| AC-8 | `test_agent_wildcard_allows_update_ac8`：`agent:*` 放行 `PUT /agents/{id}` | ✅ |
| AC-9 / AC-12 | `test_delete_builtin_role_denied`、`test_assign_permissions_to_admin_denied` | ✅ |
| AC-10 / AC-13 | `test_delete_builtin_permission_denied`、`test_create_permission_rejects_invalid_format` | ✅ |
| AC-11 | `test_delete_self_denied`（`4032`） | ✅ |
| AC-16 | `test_assign_admin_role_requires_superuser`、`test_revoke_admin_role_requires_superuser` | ✅ |

### 3.3 全量回归

```text
$ .venv/Scripts/python.exe -m pytest test/ -q
2 failed, 136 passed in 41.14s
```

| 失败用例 | 原因 | 与本期变更的关系 |
|---|---|---|
| `test/test_jwt.py::test_my_token` | 用例内置的 JWT 已于 2026 年过期（硬编码 token） | **无关**，测试数据过期，属存量问题 |
| `test/test_file_uploader.py::test_upload` | 尝试连接真实对象存储，环境不可达（`MaxRetryError`） | **无关**，需 MinIO 环境，属存量问题 |

除上述 2 个存量环境/数据问题外，其余 136 个用例全部通过，RBAC 改造未引入回归。

---

## 4. 真实数据库验证

在项目根目录的 `chenguang.db`（存量库）上执行：

```bash
.venv/Scripts/python.exe -m alembic upgrade head   # 执行数据迁移 6934e8a7cb49
.venv/Scripts/python.exe -m alembic upgrade head   # 重复执行：无报错
.venv/Scripts/python.exe seed_rbac.py              # 第一次
.venv/Scripts/python.exe seed_rbac.py              # 第二次：新增 0 / 0
```

验证结果：

| 检查项 | 结果 |
|---|---|
| `permissions` 总数 | 65 |
| 权限码重复 | 无 |
| 内置角色 | `admin` / `operator` / `viewer` 均存在 |
| `admin` 权限数 | 65 |
| `viewer` 权限数 | 18 |
| `operator` 权限数 | 3（存量角色，按「已存在则完全不动」策略保留原 3 条） |
| Alembic 版本 | `6934e8a7cb49` |
| 重复执行迁移/播种 | 无报错、无重复行 |

> 说明：存量库中的 `operator` 角色原本仅有 3 条权限。按 PRD R2 与角色模块计划「已存在角色不重置权限集合」的约定，播种不覆盖该角色，避免抹掉管理员的既有配置。全新数据库初始化时 `operator` 会获得 23 条预设权限。

---

## 5. 已覆盖的接口 × 权限映射

`test/test_rbac_module_api.py` 对 PRD 7.2 中 6 个业务模块的 51 条受控接口逐条断言「无权限 → `code=403` 且提示所需权限码」，并覆盖 6 个列表接口的 `模块:*` 通配放行与 AC-8。

接口总数自检结果：

| 类别 | 数量 |
|---|---:|
| 公开接口（登录 / 验证码 / 健康检查） | 4（PRD 计 3 个业务公开 + `/health`） |
| 仅需登录（`GET /users/me`） | 1 |
| 需权限 | 72 |

---

## 6. 已知限制与待确认点

1. **`PUT /users/{id}` 未实现**：PRD 7.4 已登记为缺口，本期未补，`user:update` 与 `4033` 随之延期。
2. **存量 `operator` 角色权限为 3 条**：见第 4 节说明；如需在演示库补齐为 23 条，可手工调用 `PUT /roles/{id}/permissions`。
3. **前端未纳入本报告**：本期仅后端；前端 403 提示与创建用户角色多选属前端计划范围。
4. **性能未做压测**：权限判定为每请求 1 次 JOIN 查询，PRD 9 的 P95 指标尚未实测。
5. **RBAC 包位置**：按用户要求，RBAC 作为独立模块放在 `src/modules/rbac/`（实施计划原文曾建议 `src/core/permissions.py`），已同步更新全部引用。
6. **2 个存量测试失败**：`test_my_token`（token 过期）与 `test_file_uploader`（依赖 MinIO 环境），均与本期无关，建议后续择机修正。

---

## 7. 复现命令

```bash
# 仅运行 RBAC 测试
.venv/Scripts/python.exe -m pytest test/test_rbac_permissions.py test/test_rbac_auth_transport.py \
  test/test_rbac_deps.py test/test_rbac_seed.py test/test_rbac_user.py test/test_rbac_role.py \
  test/test_rbac_permission.py test/test_rbac_module_api.py test/test_rbac_route_coverage.py -q

# 全量回归
.venv/Scripts/python.exe -m pytest test/ -q

# 数据库迁移与播种（幂等）
.venv/Scripts/python.exe -m alembic upgrade head
.venv/Scripts/python.exe seed_rbac.py
```

---

## 8. AI 复核摘要

- **事实核验**：测试用例中的路径、权限码、业务码（401/403/4031/4032/4034/4035）与 PRD V3 及代码实现一致；65/23/18 条常量与 PRD 6.4.3/6.4.4 逐条对齐。
- **结构核验**：九个测试文件分别对应纯函数、依赖、播种、三个系统模块、六个业务模块与路由覆盖，无重复或遗漏。
- **可执行性核验**：报告中的命令已在当前环境实际执行，输出与正文记录一致。
- **待确认点**：第 6 节第 1、2、4 项需用户确认是否接受当前边界。
