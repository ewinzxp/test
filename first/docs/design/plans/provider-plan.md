# 模型供应商模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 供应商的 6 个接口全部纳入登录与权限校验，`provider:test` 的权限判定必须先于任何外呼。

**Architecture:** 仅在 `src/modules/provider/api.py` 的路由处理函数上挂载 `require_permission`，不改动 Service 与 Repository。

**Tech Stack:** Python 3.13、FastAPI、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（7.2、6.4.6）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- 权限码：一个接口一个码，全部来自 `provider:*` 组（共 7 条：6 动作 + 通配）。
- 判定在业务逻辑之前，被拒请求不得产生副作用或发起外部请求。
- 测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **测试连接接口**：无 `provider:test` 的用户调用 `/providers/{id}/test` 时必须被拒，且**不得**发起任何 HTTP 外呼。
2. **通配生效**：持有 `provider:*` 的用户可调用全部 6 个动作。
3. **读接口与控制接口分开**：只有 `provider:list` 不能删除供应商。
4. **未登录**：不带 token 调用任一接口返回 HTTP 401。
5. **路径参数接口**：`/providers/{id}` 的读、改、删分别对应 read/update/delete，不能共用一个码。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/provider/api.py` | 6 个路由挂载权限依赖 | 修改 |
| `test/test_provider_rbac.py` | 权限行为测试 | 新建 |

## 接口 × 权限

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/providers` | `provider:list` |
| GET | `/providers/{id}` | `provider:read` |
| POST | `/providers` | `provider:create` |
| PUT | `/providers/{id}` | `provider:update` |
| DELETE | `/providers/{id}` | `provider:delete` |
| POST | `/providers/{id}/test` | `provider:test` |

---

### Task 1: 挂载权限依赖

**Files:**
- Modify: `src/modules/provider/api.py`
- Test: `test/test_provider_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

新建 `test/test_provider_rbac.py`，用 `TestClient` + 覆盖 `get_current_user` / `get_current_permission_codes` / `get_db`：
- `test_provider_list_denied_without_permission`：权限集合 `{"model:list"}`，`GET /api/v1/providers` → `code == 403`，message 含 `provider:list`
- `test_provider_test_endpoint_denied`：权限集合 `{"provider:list"}`，`POST /api/v1/providers/1/test` → `code == 403`
- `test_provider_wildcard_allows_test`：权限集合 `{"provider:*"}` → `code == 200`（外呼依赖用桩替换）

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_provider_rbac.py -v`
Expected: FAIL（当前无校验）

- [ ] **Step 3: 实现**

按上表给每个路由增加 `Depends(require_permission("..."))` 参数；处理函数原有参数顺序不变。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_provider_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/provider/api.py test/test_provider_rbac.py
git commit -m "供应商接口挂载 RBAC 权限校验"
```

---

## 交付边界

- 不修改供应商的业务逻辑与外部连接实现。
