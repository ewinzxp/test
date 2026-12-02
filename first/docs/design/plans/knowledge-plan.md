# 知识库模块实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 知识库模块的 15 个接口全部纳入登录与权限校验；上传、重试等有副作用的操作必须在权限校验通过后才执行。

**Architecture:** 仅在 `src/modules/knowledge/api.py` 挂载 `require_permission`；现有 `POST /knowledge-bases/{kb_id}/documents` 上的 `get_current_user` 替换为 `require_permission("knowledge:upload")`，其余接口按表挂载。

**Tech Stack:** Python 3.13、FastAPI、pytest + pytest-asyncio

**Spec:** `docs/prd/PROJECT_PRD_V3.md`（7.2、6.4.6）

## Global Constraints

- 认证失败 → HTTP 401 + 业务码 401；授权失败 → HTTP 200 + 业务码 403。
- 权限码来自 `knowledge:*` 组（9 条：8 动作 + 通配）。
- 判定必须先于业务逻辑；被拒请求不得写库、不得上传 MinIO、不得触发后台任务。
- 测试位于 `test/`，异步测试使用 `@pytest.mark.asyncio`；提交为单行中文摘要。

## Review Focus

1. **上传的副作用**：无 `knowledge:upload` 时上传文档必须被拒，且 MinIO 中不得出现对象、不得创建文档记录、不得排入后台任务。
2. **文档删除与重试归 upload**：`DELETE /documents/{doc}` 与 `POST /documents/{doc}/retry` 都用 `knowledge:upload`，不是 `knowledge:delete`。
3. **分段编辑与删除归 segment**：`PUT/DELETE /segments/{seg}` 用 `knowledge:segment`，不是 `knowledge:update`。
4. **检索测试单独成码**：`POST /{id}/retrieval-test` 用 `knowledge:retrieval`，只读用户不能调。
5. **已有的登录依赖不能遗漏**：`POST /knowledge-bases/{kb_id}/documents` 原本已有 `get_current_user`，替换时不得出现重复依赖或丢失校验。

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/modules/knowledge/api.py` | 15 个路由挂载权限依赖 | 修改 |
| `test/test_knowledge_rbac.py` | 权限行为测试 | 新建 |

## 接口 × 权限

| 方法 | 路径 | 权限 |
|---|---|---|
| GET | `/knowledge-bases` | `knowledge:list` |
| GET | `/knowledge-bases/{id}` | `knowledge:read` |
| GET | `/knowledge-bases/{id}/documents` | `knowledge:read` |
| GET | `/knowledge-bases/{id}/documents/{doc}/segments` | `knowledge:read` |
| GET | `/knowledge-bases/{id}/segments` | `knowledge:read` |
| POST | `/knowledge-bases` | `knowledge:create` |
| PUT | `/knowledge-bases/{id}` | `knowledge:update` |
| PUT | `/knowledge-bases/{id}/config` | `knowledge:update` |
| DELETE | `/knowledge-bases/{id}` | `knowledge:delete` |
| POST | `/knowledge-bases/{id}/documents` | `knowledge:upload` |
| DELETE | `/knowledge-bases/{id}/documents/{doc}` | `knowledge:upload` |
| POST | `/knowledge-bases/{id}/documents/{doc}/retry` | `knowledge:upload` |
| PUT | `/knowledge-bases/{id}/segments/{seg}` | `knowledge:segment` |
| DELETE | `/knowledge-bases/{id}/segments/{seg}` | `knowledge:segment` |
| POST | `/knowledge-bases/{id}/retrieval-test` | `knowledge:retrieval` |

---

### Task 1: 挂载权限依赖

**Files:**
- Modify: `src/modules/knowledge/api.py`
- Test: `test/test_knowledge_rbac.py`

**Interfaces:**
- Consumes: `require_permission`
- Produces: 无新增接口

- [ ] **Step 1: 写失败测试**

用 `TestClient` + 依赖覆盖：
- `test_knowledge_list_denied`：权限集合 `{"user:list"}`，`GET /api/v1/knowledge-bases` → `code == 403`
- `test_knowledge_upload_denied_before_side_effect`：权限集合 `{"knowledge:read"}`，`POST /api/v1/knowledge-bases/1/documents`（带一个内存文件）→ `code == 403`，且 Service 的上传函数未被调用（用桩记录调用次数为 0）
- `test_knowledge_retrieval_requires_retrieval_code`：权限集合 `{"knowledge:read"}`，`POST /api/v1/knowledge-bases/1/retrieval-test` → `code == 403`
- `test_knowledge_wildcard_allows_all`：权限集合 `{"knowledge:*"}`，抽样 `GET` 与 `POST` → `code == 200`

- [ ] **Step 2: 运行测试确认失败**

Run: `pytest test/test_knowledge_rbac.py -v`
Expected: FAIL

- [ ] **Step 3: 实现**

按上表逐个挂载 `Depends(require_permission("..."))`。上传接口：删掉原有的 `user: User = Depends(get_current_user)`，替换为 `User = Depends(require_permission("knowledge:upload"))`；若处理函数中用到 user，改用具名参数接收。

- [ ] **Step 4: 运行测试确认通过**

Run: `pytest test/test_knowledge_rbac.py -v`
Expected: PASS

- [ ] **Step 5: 回归**

Run: `pytest test/ -v`
Expected: 全绿

- [ ] **Step 6: 提交**

```bash
git add src/modules/knowledge/api.py test/test_knowledge_rbac.py
git commit -m "知识库接口挂载 RBAC 权限校验"
```

---

## 交付边界

- 不修改知识库的分段、检索与 MinIO 实现。
