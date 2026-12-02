# 模型模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 模型模块的 5 个接口全部纳入登录与权限校验。

**Architecture:** 仅在 `src/modules/model/api.py` 挂载 `require_permission`，不改动 Service 与 Repository。

**Tech Stack:** Python 3.13、FastAPI、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（7.2、6.4.6）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- 权限码来自 `model:*` 组（6 条：5 动作 + 通配）。
- 判定必须先于业务逻辑。测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **读与写分离**：只有 `model:list` / `model:read` 的用户不能创建或删除模型。
2. **通配生效**：`model:*` 覆盖全部 5 个动作。
3. **路径参数**：`GET /models/{id}` 用 `model:read`，`PUT` 用 `model:update`，`DELETE` 用 `model:delete`。
4. **未登录**：任一接口不带 token 返回 HTTP 401。
5. **列表接口**：`GET /models` 是分页列表，使用 `model:list` 而非 `model:read`。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/model/api.py` | 5 个路由挂载权限依赖 | 修改 |
| `test/test_model_rbac.py` | 权限行为测试 | 新建 |

## 接口 × 权限

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/models` | `model:list` |
| GET | `/models/{id}` | `model:read` |
| POST | `/models` | `model:create` |
| PUT | `/models/{id}` | `model:update` |
| DELETE | `/models/{id}` | `model:delete` |

---

### Task 1: 挂载权限依赖

**Files:**
- Modify: `src/modules/model/api.py`
- Test: `test/test_model_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

用 `TestClient` + 依赖覆盖：
- `test_model_list_denied_without_permission`：权限集合 `{"provider:list"}`，`GET /api/v1/models` → `code == 403`
- `test_model_create_denied_for_readonly`：权限集合 `{"model:list", "model:read"}`，`POST /api/v1/models` → `code == 403` 且未落库
- `test_model_wildcard_allows_all`：权限集合 `{"model:*"}`，`GET /api/v1/models` → `code == 200`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_model_rbac.py -v`
Expected: FAIL

- [ ] **Step 3: 实现**

按上表挂载 `Depends(require_permission("..."))`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_model_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/model/api.py test/test_model_rbac.py
git commit -m "模型接口挂载 RBAC 权限校验"
```

---

## 交付边界

- 不修改模型的业务逻辑。
