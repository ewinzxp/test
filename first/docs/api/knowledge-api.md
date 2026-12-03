# 知识库模块 API

> 路由前缀：`/api/v1/knowledge-bases` · 接口数：15 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.3 / 7.2 |
| 代码位置 | `src/modules/knowledge/` |
| 对象存储 | MinIO（桶 `knowledge-docs`） |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 44 | POST | `/knowledge-bases` | 创建知识库 | `knowledge:create` |
| 45 | GET | `/knowledge-bases` | 知识库列表 | `knowledge:list` |
| 46 | GET | `/knowledge-bases/{kb_id}` | 知识库详情 | `knowledge:read` |
| 47 | PUT | `/knowledge-bases/{kb_id}` | 更新知识库 | `knowledge:update` |
| 48 | PUT | `/knowledge-bases/{kb_id}/config` | 更新分段/检索配置 | `knowledge:update` |
| 49 | DELETE | `/knowledge-bases/{kb_id}` | 删除知识库 | `knowledge:delete` |
| 50 | POST | `/knowledge-bases/{kb_id}/documents` | 上传文档 | `knowledge:upload` |
| 51 | GET | `/knowledge-bases/{kb_id}/documents` | 文档列表 | `knowledge:read` |
| 52 | DELETE | `/knowledge-bases/{kb_id}/documents/{doc_id}` | 删除文档 | `knowledge:upload` |
| 53 | POST | `/knowledge-bases/{kb_id}/documents/{doc_id}/retry` | 重试失败文档 | `knowledge:upload` |
| 54 | GET | `/knowledge-bases/{kb_id}/documents/{doc_id}/segments` | 文档分段列表 | `knowledge:read` |
| 55 | GET | `/knowledge-bases/{kb_id}/segments` | 分段列表 | `knowledge:read` |
| 56 | PUT | `/knowledge-bases/{kb_id}/segments/{seg_id}` | 编辑分段 | `knowledge:segment` |
| 57 | DELETE | `/knowledge-bases/{kb_id}/segments/{seg_id}` | 删除分段 | `knowledge:segment` |
| 58 | POST | `/knowledge-bases/{kb_id}/retrieval-test` | 检索测试 | `knowledge:retrieval` |

---

## 2. 数据结构

### 2.1 KnowledgeBaseRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 知识库 ID |
| `name` | string | 名称 |
| `description` | string \| null | 描述 |
| `status` | string | `empty` / `ready` / `indexing` / `error`；新建为 `empty` |
| `document_count` | int | 文档数量 |
| `segment_count` | int | 分段数量 |
| `embedding_model` | string | 向量化模型，默认 `text-embedding-ada-002` |
| `chunk_method` | string | 分段方式：`fixed` / `sentence` / `paragraph`，默认 `fixed` |
| `chunk_size` | int | 分段大小（tokens），默认 `500` |
| `chunk_overlap` | int | 重叠大小（tokens），默认 `50` |
| `retrieval_strategy` | string | 检索策略：`vector` / `fulltext` / `hybrid`，默认 `hybrid` |
| `top_k` | int | 返回结果数，默认 `5` |
| `similarity_threshold` | float | 相似度阈值，默认 `0.7` |
| `created_by` | string \| null | 创建者（当前实现为 `null`，GAP-6） |
| `created_at` | string(datetime) | 创建时间 |
| `updated_at` | string(datetime) | 更新时间 |

### 2.2 KnowledgeBaseCreate（请求）

| 字段 | 类型 | 必填 | 默认值 | 约束 | 说明 |
|---|---|---|---|---|---|
| `name` | string | 是 | — | — | 名称 |
| `description` | string \| null | 否 | — | — | 描述 |
| `embedding_model` | string | 否 | `text-embedding-ada-002` | — | 向量化模型 |
| `chunk_method` | string | 否 | `fixed` | — | 分段方式 |
| `chunk_size` | int | 否 | `500` | `100 ~ 2000` | 分段大小 |
| `chunk_overlap` | int | 否 | `50` | `0 ~ 500` | 重叠大小 |
| `retrieval_strategy` | string | 否 | `hybrid` | — | 检索策略 |
| `top_k` | int | 否 | `5` | `1 ~ 20` | 返回结果数 |
| `similarity_threshold` | float | 否 | `0.7` | `0.0 ~ 1.0` | 相似度阈值 |

### 2.3 KnowledgeBaseUpdate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string \| null | 否 | 名称 |
| `description` | string \| null | 否 | 描述 |
| `embedding_model` | string \| null | 否 | 向量化模型 |

### 2.4 KnowledgeBaseConfigUpdate（请求）

所有字段可选：`embedding_model`、`chunk_method`、`chunk_size`（100~2000）、`chunk_overlap`（0~500）、`retrieval_strategy`、`top_k`（1~20）、`similarity_threshold`（0~1）。

### 2.5 DocumentRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 文档 ID |
| `knowledge_base_id` | int | 所属知识库 ID |
| `file_name` | string | 原始文件名 |
| `file_type` | string | **扩展名**（如 `pdf`、`docx`），注意不是 MIME |
| `file_size` | string \| null | 人类可读大小，如 `12.3KB` / `1.5MB` |
| `minio_path` | string \| null | MinIO 对象路径，如 `kb/1/<uuid>.pdf` |
| `status` | string | `pending` / `processing` / `completed` / `failed`；上传后为 `pending` |
| `segment_count` | int | 分段数量 |
| `word_count` | int | 字数 |
| `error_message` | string \| null | 处理失败原因 |
| `uploaded_by` | string \| null | 上传者用户 ID（字符串） |
| `uploaded_at` | string(datetime) \| null | 上传时间（对应 `created_at`） |
| `processed_at` | string(datetime) \| null | 处理完成时间 |

### 2.6 SegmentRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 分段 ID |
| `knowledge_base_id` | int | 所属知识库 ID |
| `document_id` | int | 所属文档 ID |
| `position` | int | 在文档中的位置序号 |
| `content` | string | 分段内容 |
| `word_count` | int | 字数 |
| `token_count` | int | Token 数 |
| `hit_count` | int | 检索命中次数 |
| `created_at` | string(datetime) | 创建时间 |
| `updated_at` | string(datetime) | 更新时间 |

### 2.7 SegmentUpdate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `content` | string \| null | 否 | 分段内容；更新时同步重算 `word_count`/`token_count` |

### 2.8 RetrievalTestRequest / Result

**请求**

| 字段 | 类型 | 必填 | 默认值 | 约束 | 说明 |
|---|---|---|---|---|---|
| `query` | string | 是 | — | — | 检索语句 |
| `strategy` | string | 否 | `hybrid` | — | 检索策略 |
| `top_k` | int | 否 | `5` | `1 ~ 20` | 返回条数 |
| `similarity_threshold` | float | 否 | `0.7` | `0.0 ~ 1.0` | 相似度阈值 |

**结果项**

| 字段 | 类型 | 说明 |
|---|---|---|
| `segment_id` | int | 分段 ID |
| `document_id` | int | 文档 ID |
| `document_name` | string | 文档文件名 |
| `content` | string | 分段内容 |
| `score` | float | 相似度得分 |
| `position` | int | 分段位置 |

---

## 3. 接口详情

### 3.1 创建知识库

```
POST /api/v1/knowledge-bases
```

- **权限**：`knowledge:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "产品手册",
  "description": "产品使用说明文档库",
  "embedding_model": "text-embedding-ada-002",
  "chunk_method": "fixed",
  "chunk_size": 500,
  "chunk_overlap": 50,
  "retrieval_strategy": "hybrid",
  "top_k": 5,
  "similarity_threshold": 0.7
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "name": "产品手册",
    "description": "产品使用说明文档库",
    "status": "empty",
    "document_count": 0,
    "segment_count": 0,
    "embedding_model": "text-embedding-ada-002",
    "chunk_method": "fixed",
    "chunk_size": 500,
    "chunk_overlap": 50,
    "retrieval_strategy": "hybrid",
    "top_k": 5,
    "similarity_threshold": 0.7,
    "created_by": null,
    "created_at": "2026-12-03T10:00:00",
    "updated_at": "2026-12-03T10:00:00"
  }
}
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 422 | 422 | — | 数值越界或字段缺失 |

---

### 3.2 知识库列表

```
GET /api/v1/knowledge-bases
```

- **权限**：`knowledge:list`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `name`、`description`）

**成功响应**：`PageResult<KnowledgeBaseRead>`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "name": "产品手册",
        "description": "产品使用说明文档库",
        "status": "empty",
        "document_count": 0,
        "segment_count": 0,
        "embedding_model": "text-embedding-ada-002",
        "chunk_method": "fixed",
        "chunk_size": 500,
        "chunk_overlap": 50,
        "retrieval_strategy": "hybrid",
        "top_k": 5,
        "similarity_threshold": 0.7,
        "created_by": null,
        "created_at": "2026-12-03T10:00:00",
        "updated_at": "2026-12-03T10:00:00"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

---

### 3.3 知识库详情

```
GET /api/v1/knowledge-bases/{kb_id}
```

- **权限**：`knowledge:read`

**成功响应**：`KnowledgeBaseRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43001 | 200 | 知识库不存在 | ID 不存在 |

---

### 3.4 更新知识库

```
PUT /api/v1/knowledge-bases/{kb_id}
```

- **权限**：`knowledge:update`
- **Content-Type**：`application/json`

**请求体（字段均可选）**

```json
{
  "name": "产品手册 V2",
  "description": "更新后的描述"
}
```

**成功响应**：`KnowledgeBaseRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43001 | 200 | 知识库不存在 | ID 不存在 |

---

### 3.5 更新分段 / 检索配置

```
PUT /api/v1/knowledge-bases/{kb_id}/config
```

- **权限**：`knowledge:update`
- **Content-Type**：`application/json`

**请求体（字段均可选）**

```json
{
  "chunk_method": "sentence",
  "chunk_size": 800,
  "chunk_overlap": 100,
  "retrieval_strategy": "vector",
  "top_k": 10,
  "similarity_threshold": 0.75
}
```

**成功响应**：`KnowledgeBaseRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43001 | 200 | 知识库不存在 | ID 不存在 |
| 422 | 422 | — | 数值越界 |

> 配置变更仅影响后续文档处理，不自动重新分段已有文档。

---

### 3.6 删除知识库

```
DELETE /api/v1/knowledge-bases/{kb_id}
```

- **权限**：`knowledge:delete`

**成功响应**

```json
{ "code": 200, "message": "删除成功", "data": null }
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43001 | 200 | 知识库不存在 | ID 不存在 |

> 删除知识库不清理 MinIO 中已上传的文档对象；SQLite 下文档/分段级联亦不保证生效。

---

### 3.7 上传文档

```
POST /api/v1/knowledge-bases/{kb_id}/documents
```

- **权限**：`knowledge:upload`
- **Content-Type**：`multipart/form-data`
- **表单字段**

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `file` | file | 是 | 待上传文件 |

**允许的 MIME 类型**

| MIME | 说明 |
|---|---|
| `application/pdf` | PDF |
| `application/msword` | DOC |
| `application/vnd.openxmlformats-officedocument.wordprocessingml.document` | DOCX |
| `text/plain` | TXT |
| `text/markdown` | Markdown |
| `text/html` | HTML |
| `text/csv` | CSV |
| `application/vnd.ms-excel` | XLS |
| `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | XLSX |

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "knowledge_base_id": 1,
    "file_name": "manual.pdf",
    "file_type": "pdf",
    "file_size": "1.5MB",
    "minio_path": "kb/1/7f3c9a2e4b5d4c6f8a1b2c3d4e5f6a7b.pdf",
    "status": "pending",
    "segment_count": 0,
    "word_count": 0,
    "error_message": null,
    "uploaded_by": "1",
    "uploaded_at": "2026-12-03T10:05:00",
    "processed_at": null
  }
}
```

**处理流程**

1. 校验知识库存在。
2. 校验 MIME 白名单。
3. 以 `kb/{kb_id}/{uuid}.{ext}` 上传 MinIO。
4. 写入 `documents` 表，状态 `pending`，`uploaded_by` 记录当前用户 ID。
5. 知识库 `document_count + 1`。
6. 文档解析/分段任务尚未接入（`BackgroundTasks` 参数已预留）。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43001 | 200 | 知识库不存在 | `kb_id` 不存在 |
| 43002 | 200 | 不支持的文件类型: `<mime>` | MIME 不在白名单 |
| 422 | 422 | — | 缺少 `file` 字段 |
| 500 | 500 | 服务器内部错误 | MinIO 不可达等 |

**示例**

```bash
curl -s -X POST http://127.0.0.1:8080/api/v1/knowledge-bases/1/documents \
  -H "Authorization: Bearer <access_token>" \
  -F "file=@./manual.pdf"
```

> 缺少 `Authorization` 时需返回 401；该接口是 RBAC 之前唯二挂载登录校验的接口之一。

---

### 3.8 文档列表

```
GET /api/v1/knowledge-bases/{kb_id}/documents
```

- **权限**：`knowledge:read`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `file_name`）

**成功响应**：`PageResult<DocumentRead>`，按文档 ID 倒序。

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "knowledge_base_id": 1,
        "file_name": "manual.pdf",
        "file_type": "pdf",
        "file_size": "1.5MB",
        "minio_path": "kb/1/7f3c9a2e4b5d4c6f8a1b2c3d4e5f6a7b.pdf",
        "status": "pending",
        "segment_count": 0,
        "word_count": 0,
        "error_message": null,
        "uploaded_by": "1",
        "uploaded_at": "2026-12-03T10:05:00",
        "processed_at": null
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

> 未校验知识库是否存在；不存在的 `kb_id` 返回空列表。

---

### 3.9 删除文档

```
DELETE /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}
```

- **权限**：`knowledge:upload`

**成功响应**

```json
{ "code": 200, "message": "删除成功", "data": null }
```

**业务规则**

1. 校验文档属于该知识库。
2. 从 MinIO 删除对象。
3. 知识库 `document_count` 减 1，`segment_count` 减去该文档分段数。
4. 删除文档记录（分段依赖 ORM 级联，SQLite 下不保证）。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43002 | 200 | 文档不存在 | 文档 ID 不存在或不属于该知识库 |

---

### 3.10 重试失败文档

```
POST /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry
```

- **权限**：`knowledge:upload`
- **请求体**：无

**成功响应**：`DocumentRead`（状态重置为 `pending`）

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "knowledge_base_id": 1,
    "file_name": "manual.pdf",
    "file_type": "pdf",
    "file_size": "1.5MB",
    "minio_path": "kb/1/7f3c9a2e4b5d4c6f8a1b2c3d4e5f6a7b.pdf",
    "status": "pending",
    "segment_count": 0,
    "word_count": 0,
    "error_message": null,
    "uploaded_by": "1",
    "uploaded_at": "2026-12-03T10:05:00",
    "processed_at": null
  }
}
```

**业务规则**

1. 仅 `status = failed` 的文档允许重试。
2. 清除旧分段，`segment_count`、`error_message` 重置。
3. 重新触发处理的逻辑尚未接入。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43002 | 200 | 文档不存在 | 文档不存在或不属于该知识库 |
| 43011 | 200 | 只有失败的文档才能重试 | 状态不是 `failed` |

---

### 3.11 文档分段列表

```
GET /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments
```

- **权限**：`knowledge:read`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）

**成功响应**：`PageResult<SegmentRead>`，按 `position` 升序。

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "knowledge_base_id": 1,
        "document_id": 1,
        "position": 0,
        "content": "第一章 产品概述……",
        "word_count": 120,
        "token_count": 120,
        "hit_count": 0,
        "created_at": "2026-12-03T10:06:00",
        "updated_at": "2026-12-03T10:06:00"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

---

### 3.12 分段列表

```
GET /api/v1/knowledge-bases/{kb_id}/segments
```

- **权限**：`knowledge:read`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）

**成功响应**：`PageResult<SegmentRead>`，按 `document_id`、`position` 升序。

> 与 3.11 的区别：跨文档查询该知识库全部分段；3.11 限定单文档。

---

### 3.13 编辑分段

```
PUT /api/v1/knowledge-bases/{kb_id}/segments/{seg_id}
```

- **权限**：`knowledge:segment`
- **Content-Type**：`application/json`

**请求体**

```json
{ "content": "修订后的分段内容" }
```

**成功响应**：`SegmentRead`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "knowledge_base_id": 1,
    "document_id": 1,
    "position": 0,
    "content": "修订后的分段内容",
    "word_count": 8,
    "token_count": 8,
    "hit_count": 0,
    "created_at": "2026-12-03T10:06:00",
    "updated_at": "2026-12-03T10:10:00"
  }
}
```

**业务规则**

- 分段必须属于该知识库。
- 更新内容后重算 `word_count` / `token_count`（当前两者均按字符数计算）。
- 不重写 MinIO 原文件，也不重建向量索引。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43003 | 200 | 分段不存在 | 分段不存在或不属于该知识库 |

---

### 3.14 删除分段

```
DELETE /api/v1/knowledge-bases/{kb_id}/segments/{seg_id}
```

- **权限**：`knowledge:segment`

**成功响应**

```json
{ "code": 200, "message": "删除成功", "data": null }
```

**业务规则**

- 同步递减文档与知识库的 `segment_count`。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 43003 | 200 | 分段不存在 | 分段不存在或不属于该知识库 |

---

### 3.15 检索测试

```
POST /api/v1/knowledge-bases/{kb_id}/retrieval-test
```

- **权限**：`knowledge:retrieval`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "query": "如何重置密码",
  "strategy": "hybrid",
  "top_k": 5,
  "similarity_threshold": 0.7
}
```

**当前响应（未实现）**

```json
{
  "code": 200,
  "message": "success",
  "data": null
}
```

> 检索逻辑为 TODO（规划为文本相似度/向量检索），当前固定返回 `null`（GAP-2）。响应契约预留为 `RetrievalTestResult[]`，字段见 §2.8。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 422 | 422 | — | 参数越界或缺失 |

---

## 4. 备注

1. 上传与重试均未真正触发解析/分段任务，文档会长期停留在 `pending`。
2. `GET` 文档/分段列表不校验父资源是否存在，返回空列表而非 404。
3. 删除知识库/文档不会清理 MinIO 中所有关联对象（删文档会删对象；删知识库不会）。
4. `knowledge:upload` 同时覆盖上传、删除、重试文档三种动作。

---

## 5. 变更与复核

- **AI 复核**：15 个接口与 `src/modules/knowledge/api.py` 一致；字段、默认值、范围约束对照 `src/modules/knowledge/schema.py`；MIME 白名单、计数变更、错误码对照 `src/modules/knowledge/service.py`；列表排序对照 `src/modules/knowledge/repository.py`；`retrieval_test` 返回 `None` 已实读确认。
- **待确认**：文档处理任务（解析/分段/向量化）与检索测试的排期。
