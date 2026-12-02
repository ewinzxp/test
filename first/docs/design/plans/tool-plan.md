# 工具模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 工具模块的 8 个接口全部纳入登录与权限校验；工具测试与启停用使用独立权限码。

**Architecture:** 仅在 `src/modules/tool/api.py` 挂载 `require_permission`，不改动 Service 与 Repository。

**Tech Stack:** Python 3.13、FastAPI、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（7.2、6.4.6）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- 权限码来自 `tool:*` 组（8 条：7 动作 + 通配）。
- 判定必须先于业务逻辑；被拒的测试请求不得调用外部工具。
- 测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **启用与禁用同码**：`/tools/{id}/enable` 与 `/tools/{id}/disable` 都用 `tool:enable`。
2. **工具测试单独成码**：`POST /tools/{id}/test` 用 `tool:test`，仅有 `tool:read` 不能执行。
3. **只有 `tool:update` 不能启用工具**：编辑定义与切换启用状态是两件事。
4. **未登录**：任一接口不带 token 返回 HTTP 401。
5. **通配生效**：`tool:*` 覆盖全部 8 个接口。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/tool/api.py` | 8 个路由挂载权限依赖 | 修改 |
| `test/test_tool_rbac.py` | 权限行为测试 | 新建 |

## 接口 × 权限

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/tools` | `tool:list` |
| GET | `/tools/{id}` | `tool:read` |
| POST | `/tools` | `tool:create` |
| PUT | `/tools/{id}` | `tool:update` |
| DELETE | `/tools/{id}` | `tool:delete` |
| POST | `/tools/{id}/test` | `tool:test` |
| POST | `/tools/{id}/enable` | `tool:enable` |
| POST | `/tools/{id}/disable` | `tool:enable` |

---

### Task 1: 挂载权限依赖

**Files:**
- Modify: `src/modules/tool/api.py`
- Test: `test/test_tool_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

用 `TestClient` + 依赖覆盖：
- `test_tool_list_denied`：权限集合 `{"model:list"}`，`GET /api/v1/tools` → `code == 403`
- `test_tool_test_endpoint_denied`：权限集合 `{"tool:read"}`，`POST /api/v1/tools/1/test` → `code == 403`
- `test_tool_enable_denied_for_editor`：权限集合 `{"tool:update"}`，`POST /api/v1/tools/1/enable` → `code == 403`
- `test_tool_wildcard_allows_all`：权限集合 `{"tool:*"}`，抽样 `GET` 与 `enable` → `code == 200`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_tool_rbac.py -v`
Expected: FAIL

- [ ] **Step 3: 实现**

按上表挂载 `Depends(require_permission("..."))`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_tool_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/tool/api.py test/test_tool_rbac.py
git commit -m "工具接口挂载 RBAC 权限校验"
```

---

## 交付边界

- 不修改工具的执行、注册与调用逻辑。
