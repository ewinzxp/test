# Prompt 模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prompt 模块的 8 个接口全部纳入登录与权限校验，发布与回滚共用一个权限码。

**Architecture:** 仅在 `src/modules/prompt/api.py` 挂载 `require_permission`，不改动 Service 与 Repository。

**Tech Stack:** Python 3.13、FastAPI、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（7.2、6.4.6）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- 权限码来自 `prompt:*` 组（7 条：6 动作 + 通配）。
- 判定必须先于业务逻辑。测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **版本接口是读接口**：`GET /prompts/{id}/versions` 用 `prompt:read`，`GET /prompts/{id}` 也用 `prompt:read`。
2. **发布与回滚同码**：两者都是 `prompt:publish`，只读用户不能触发。
3. **只有 `prompt:update` 不能发布**：编辑与发布是两件事。
4. **未登录**：任一接口不带 token 返回 HTTP 401。
5. **通配生效**：`prompt:*` 覆盖全部 8 个接口。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/prompt/api.py` | 8 个路由挂载权限依赖 | 修改 |
| `test/test_prompt_rbac.py` | 权限行为测试 | 新建 |

## 接口 × 权限

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/prompts` | `prompt:list` |
| GET | `/prompts/{id}` | `prompt:read` |
| GET | `/prompts/{id}/versions` | `prompt:read` |
| POST | `/prompts` | `prompt:create` |
| PUT | `/prompts/{id}` | `prompt:update` |
| DELETE | `/prompts/{id}` | `prompt:delete` |
| POST | `/prompts/{id}/publish` | `prompt:publish` |
| POST | `/prompts/{id}/rollback` | `prompt:publish` |

---

### Task 1: 挂载权限依赖

**Files:**
- Modify: `src/modules/prompt/api.py`
- Test: `test/test_prompt_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

用 `TestClient` + 依赖覆盖：
- `test_prompt_list_denied`：权限集合 `{"agent:list"}`，`GET /api/v1/prompts` → `code == 403`
- `test_prompt_publish_denied_without_publish`：权限集合 `{"prompt:read", "prompt:update"}`，`POST /api/v1/prompts/1/publish` → `code == 403`
- `test_prompt_versions_allowed_with_read`：权限集合 `{"prompt:read"}`，`GET /api/v1/prompts/1/versions` → `code == 200`
- `test_prompt_wildcard_allows_publish`：权限集合 `{"prompt:*"}`，发布 → `code == 200`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_prompt_rbac.py -v`
Expected: FAIL

- [ ] **Step 3: 实现**

按上表挂载 `Depends(require_permission("..."))`。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_prompt_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/modules/prompt/api.py test/test_prompt_rbac.py
git commit -m "Prompt 接口挂载 RBAC 权限校验"
```

---

## 交付边界

- 不修改 Prompt 的业务逻辑与版本实现。
