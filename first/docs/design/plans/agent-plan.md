# Agent 模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agent 模块的 10 个接口全部纳入登录与权限校验；运行、发布、回滚使用各自权限码。

**Architecture:** 仅在 `src/modules/agent/api.py` 挂载 `require_permission`，不改动 Service 与 Repository。

**Tech Stack:** Python 3.13、FastAPI、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（7.2、6.4.6、AC-8）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- 权限码来自 `agent:*` 组（8 条：7 动作 + 通配）。
- 判定必须先于业务逻辑。测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **启停同码**：`/agents/{id}/start` 与 `/agents/{id}/stop` 都用 `agent:run`。
2. **发布与回滚同码**：都用 `agent:publish`。
3. **版本列表是读接口**：`GET /agents/{id}/versions` 用 `agent:read`。
4. **通配符验收（AC-8）**：持有 `agent:*` 的用户调用 `PUT /agents/{id}` 必须返回 200。
5. **未登录**：任一接口不带 token 返回 HTTP 401。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/agent/api.py` | 10 个路由挂载权限依赖 | 修改 |
| `test/test_agent_rbac.py` | 权限行为测试 | 新建 |

## 接口 × 权限

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/agents` | `agent:list` |
| GET | `/agents/{id}` | `agent:read` |
| GET | `/agents/{id}/versions` | `agent:read` |
| POST | `/agents` | `agent:create` |
| PUT | `/agents/{id}` | `agent:update` |
| DELETE | `/agents/{id}` | `agent:delete` |
| POST | `/agents/{id}/publish` | `agent:publish` |
| POST | `/agents/{id}/rollback` | `agent:publish` |
| POST | `/agents/{id}/start` | `agent:run` |
| POST | `/agents/{id}/stop` | `agent:run` |

---

### Task 1: 挂载权限依赖

**Files:**
- Modify: `src/modules/agent/api.py`
- Test: `test/test_agent_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

用 `TestClient` + 依赖覆盖：
- `test_agent_list_denied`：权限集合 `{"prompt:list"}`，`GET /api/v1/agents` → `code == 403`
- `test_agent_update_denied_for_reader`：权限集合 `{"agent:read"}`，`PUT /api/v1/agents/1` → `code == 403` 且数据未变
- `test_agent_wildcard_allows_update`（对应 PRD AC-8）：权限集合 `{"agent:*"}`，`PUT /api/v1/agents/1` → `code == 200`
- `test_agent_run_requires_run_code`：权限集合 `{"agent:update"}`，`POST /api/v1/agents/1/start` → `code == 403`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_agent_rbac.py -v`
Expected: FAIL

- [ ] **Step 3: 实现**

按上表挂载 `Depends(require_permission("..."))`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_agent_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/agent/api.py test/test_agent_rbac.py
git commit -m "Agent 接口挂载 RBAC 权限校验"
```

---

## 交付边界

- 不修改 Agent 的版本快照与启停实现。
