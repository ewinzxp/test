# Prompt 模块 API

> 路由前缀：`/api/v1/prompts` · 接口数：8 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.3 / 7.2 |
| 代码位置 | `src/modules/prompt/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 36 | POST | `/prompts` | 创建 Prompt | `prompt:create` |
| 37 | GET | `/prompts` | Prompt 列表 | `prompt:list` |
| 38 | GET | `/prompts/{prompt_id}` | Prompt 详情 | `prompt:read` |
| 39 | PUT | `/prompts/{prompt_id}` | 更新 Prompt | `prompt:update` |
| 40 | DELETE | `/prompts/{prompt_id}` | 删除 Prompt | `prompt:delete` |
| 41 | POST | `/prompts/{prompt_id}/publish` | 发布新版本 | `prompt:publish` |
| 42 | GET | `/prompts/{prompt_id}/versions` | 版本列表 | `prompt:read` |
| 43 | POST | `/prompts/{prompt_id}/rollback` | 回滚版本 | `prompt:publish` |

---

## 2. 数据结构

### 2.1 PromptVariable（嵌套）

| 字段 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `name` | string | 是 | — | 变量名 |
| `type` | string | 否 | `string` | `string` / `number` / `boolean` / `text` |
| `description` | string | 否 | `""` | 变量说明 |
| `default_value` | string \| null | 否 | `null` | 默认值 |
| `required` | bool | 否 | `true` | 是否必填 |

### 2.2 PromptRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | Prompt ID |
| `name` | string | 名称 |
| `description` | string \| null | 描述 |
| `category` | string | 分类，默认 `general` |
| `tags` | string[] | 标签 |
| `content` | string | 正文内容 |
| `variables` | PromptVariable[] | 变量定义 |
| `version` | string | 当前版本号，新建为 `v0.1` |
| `status` | string | `draft` / `published`；新建为 `draft` |
| `created_by` | string \| null | 创建者（当前实现为 `null`，见总览 GAP-6） |

### 2.3 PromptCreate（请求）

| 字段 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `name` | string | 是 | — | 名称 |
| `description` | string \| null | 否 | — | 描述 |
| `category` | string | 否 | `general` | 分类 |
| `tags` | string[] | 否 | `[]` | 标签 |
| `content` | string | 是 | — | 正文内容 |
| `variables` | PromptVariable[] | 否 | `[]` | 变量定义 |

### 2.4 PromptUpdate（请求）

所有字段可选：`name`、`description`、`category`、`tags`、`content`、`variables`。

### 2.5 PromptVersionRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 版本 ID |
| `prompt_id` | int | 所属 Prompt ID |
| `version` | string | 版本号 |
| `content` | string | 该版本内容快照 |
| `changelog` | string \| null | 变更说明 |
| `is_current` | bool | 是否当前版本 |
| `published_by` | string \| null | 发布者（当前实现为 `null`） |
| `published_at` | string(datetime) \| null | 发布时间 |

### 2.6 发布 / 回滚请求

| 接口 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| publish | `changelog` | string | 否 | 变更说明，默认 `""` |
| rollback | `version_id` | int | 是 | 目标版本 ID |

---

## 3. 接口详情

### 3.1 创建 Prompt

```
POST /api/v1/prompts
```

- **权限**：`prompt:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "客服回复模板",
  "description": "标准客服话术",
  "category": "support",
  "tags": ["客服", "问答"],
  "content": "你是一名客服，请用{{tone}}的语气回答：{{question}}",
  "variables": [
    { "name": "tone", "type": "string", "description": "语气", "default_value": "友好", "required": false },
    { "name": "question", "type": "string", "description": "用户问题", "default_value": null, "required": true }
  ]
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "name": "客服回复模板",
    "description": "标准客服话术",
    "category": "support",
    "tags": ["客服", "问答"],
    "content": "你是一名客服，请用{{tone}}的语气回答：{{question}}",
    "variables": [
      { "name": "tone", "type": "string", "description": "语气", "default_value": "友好", "required": false },
      { "name": "question", "type": "string", "description": "用户问题", "default_value": null, "required": true }
    ],
    "version": "v0.1",
    "status": "draft",
    "created_by": null
  }
}
```

---

### 3.2 Prompt 列表

```
GET /api/v1/prompts
```

- **权限**：`prompt:list`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `name`、`category`）

**成功响应**：`PageResult<PromptRead>`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "name": "客服回复模板",
        "description": "标准客服话术",
        "category": "support",
        "tags": ["客服", "问答"],
        "content": "你是一名客服，请用{{tone}}的语气回答：{{question}}",
        "variables": [],
        "version": "v0.1",
        "status": "draft",
        "created_by": null
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

---

### 3.3 Prompt 详情

```
GET /api/v1/prompts/{prompt_id}
```

- **权限**：`prompt:read`

**成功响应**：`PromptRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 42001 | 200 | Prompt 不存在 | ID 不存在 |

---

### 3.4 更新 Prompt

```
PUT /api/v1/prompts/{prompt_id}
```

- **权限**：`prompt:update`
- **Content-Type**：`application/json`

**请求体（字段均可选）**

```json
{
  "content": "你是一名资深客服，请用{{tone}}的语气回答：{{question}}",
  "tags": ["客服", "问答", "更新"]
}
```

**成功响应**：`PromptRead`

**业务规则**

- 仅更新非 `null` 字段。
- 更新不自动创建版本，需调用 `publish` 生成版本快照。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 42001 | 200 | Prompt 不存在 | ID 不存在 |

---

### 3.5 删除 Prompt

```
DELETE /api/v1/prompts/{prompt_id}
```

- **权限**：`prompt:delete`

**成功响应**

```json
{ "code": 200, "message": "删除成功", "data": null }
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 42001 | 200 | Prompt 不存在 | ID 不存在 |

> 版本记录随 `prompts` 删除；SQLite 下 `prompt_versions` 的 CASCADE 不保证生效，可能残留孤儿版本行。

---

### 3.6 发布新版本

```
POST /api/v1/prompts/{prompt_id}/publish
```

- **权限**：`prompt:publish`
- **Content-Type**：`application/json`

**请求体**

```json
{ "changelog": "调整客服语气描述" }
```

**成功响应**：`PromptRead`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "name": "客服回复模板",
    "description": "标准客服话术",
    "category": "support",
    "tags": ["客服", "问答", "更新"],
    "content": "你是一名资深客服，请用{{tone}}的语气回答：{{question}}",
    "variables": [],
    "version": "v0.2",
    "status": "published",
    "created_by": null
  }
}
```

**业务规则**

1. 版本号次版本递增：`v0.1 → v0.2`、`v1.2 → v1.3`。
2. 清除旧版本的 `is_current`，为当前内容创建版本快照并标记 `is_current = true`。
3. Prompt 主表 `version` 更新，`status` 置为 `published`。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 42001 | 200 | Prompt 不存在 | ID 不存在 |

---

### 3.7 版本列表

```
GET /api/v1/prompts/{prompt_id}/versions
```

- **权限**：`prompt:read`

**成功响应**：`PromptVersionRead[]`（按 ID 倒序）

```json
{
  "code": 200,
  "message": "success",
  "data": [
    {
      "id": 2,
      "prompt_id": 1,
      "version": "v0.2",
      "content": "你是一名资深客服，请用{{tone}}的语气回答：{{question}}",
      "changelog": "调整客服语气描述",
      "is_current": true,
      "published_by": null,
      "published_at": "2026-12-03T10:30:00"
    }
  ]
}
```

> 未对 Prompt 是否存在做校验，传入不存在的 ID 返回空数组 `[]`。

---

### 3.8 回滚版本

```
POST /api/v1/prompts/{prompt_id}/rollback
```

- **权限**：`prompt:publish`
- **Content-Type**：`application/json`

**请求体**

```json
{ "version_id": 1 }
```

**成功响应**：`PromptRead`（内容与版本号恢复为目标版本）

**业务规则**

1. 目标版本必须属于该 Prompt。
2. 用目标版本内容覆盖 Prompt 当前 `content`，`version` 同步为目标版本号。
3. 清除其他版本的 `is_current`，目标版本标记为当前。
4. **不回滚 `status`**，也不创建新版本记录。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 42001 | 200 | Prompt 不存在 | Prompt ID 不存在 |
| 42002 | 200 | 版本不存在 | `version_id` 不存在或不属于该 Prompt |

---

## 4. 备注

- 创建/发布接口未把当前用户传入 Service，`created_by` / `published_by` 恒为 `null`（GAP-6）。
- 版本号解析失败时按 `v0.1` 处理（内部兜底逻辑）。
- Prompt 变量仅做结构化存储，渲染与校验由调用方负责。

---

## 5. 变更与复核

- **AI 复核**：8 个接口与 `src/modules/prompt/api.py` 一致；字段对照 `src/modules/prompt/schema.py`；版本递增、发布/回滚与错误码对照 `src/modules/prompt/service.py`；版本列表无存在性校验已实读确认。
- **待确认**：回滚后 `status` 是否应保持 `published`（当前不回滚）。
