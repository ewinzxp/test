# Agent 模块 API

> 路由前缀：`/api/v1/agents` · 接口数：10 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [模型模块](model-api.md) · [Prompt 模块](prompt-api.md) · [工具模块](tool-api.md) · [知识库模块](knowledge-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.3 / 7.2 |
| 代码位置 | `src/modules/agent/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 67 | POST | `/agents` | 创建 Agent | `agent:create` |
| 68 | GET | `/agents` | Agent 列表 | `agent:list` |
| 69 | GET | `/agents/{agent_id}` | Agent 详情 | `agent:read` |
| 70 | PUT | `/agents/{agent_id}` | 更新 Agent | `agent:update` |
| 71 | DELETE | `/agents/{agent_id}` | 删除 Agent | `agent:delete` |
| 72 | POST | `/agents/{agent_id}/start` | 启动 Agent | `agent:run` |
| 73 | POST | `/agents/{agent_id}/stop` | 停止 Agent | `agent:run` |
| 74 | POST | `/agents/{agent_id}/publish` | 发布版本 | `agent:publish` |
| 75 | GET | `/agents/{agent_id}/versions` | 版本列表 | `agent:read` |
| 76 | POST | `/agents/{agent_id}/rollback` | 回滚版本 | `agent:publish` |

---

## 2. 数据结构

### 2.1 AgentConfig（嵌套，全部可选）

| 字段 | 类型 | 说明 |
|---|---|---|
| `model` | object \| null | 模型参数，如 `{ "modelId": 1, "temperature": 0.7, "maxTokens": 2048, "topP": 1 }` |
| `prompt` | object \| null | 提示词，如 `{ "systemPrompt": "...", "promptTemplateId": 1 }` |
| `rag` | object \| null | 知识库检索，如 `{ "enabled": true, "knowledgeBaseIds": [1] }` |
| `tools` | object \| null | 工具，如 `{ "enabled": true, "toolIds": [1,2] }` |
| `advanced` | object \| null | 高级配置，如 `{ "welcomeMessage": "...", "suggestedQuestions": [] }` |

### 2.2 AgentRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | Agent ID |
| `name` | string | 名称 |
| `description` | string \| null | 描述 |
| `type` | string | `conversation` / `tool` / `analysis` / `creative` / `workflow` |
| `status` | string | `draft` / `active` / `inactive` / `error`；新建为 `draft` |
| `model_id` | int \| null | 关联模型主键 |
| `config` | object \| null | Agent 配置（结构见 §2.1） |
| `success_rate` | float | 成功率（%） |
| `call_count_7d` | int | 近 7 天调用次数 |
| `version` | string | 当前版本号，新建为 `v0.1` |
| `created_by` | string \| null | 创建者（当前为 `null`，GAP-6） |
| `created_at` | string(datetime) | 创建时间 |
| `updated_at` | string(datetime) | 更新时间 |

### 2.3 AgentCreate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string | 是 | 名称 |
| `description` | string \| null | 否 | 描述 |
| `type` | string | 是 | Agent 类型 |
| `model_id` | int \| null | 否 | 关联模型 |
| `config` | AgentConfig \| null | 否 | 配置 |

### 2.4 AgentUpdate（请求）

所有字段可选：`name`、`description`、`type`、`model_id`、`config`。

### 2.5 AgentVersionRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 版本 ID |
| `agent_id` | int | 所属 Agent ID |
| `version` | string | 版本号 |
| `config` | object \| null | 该版本配置快照 |
| `changelog` | string \| null | 变更说明 |
| `is_current` | bool | 是否当前版本 |
| `published_by` | string \| null | 发布者（当前为 `null`） |
| `published_at` | string(datetime) \| null | 发布时间 |

### 2.6 发布 / 回滚请求

| 接口 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| publish | `changelog` | string | 否 | 变更说明，默认 `""` |
| rollback | `version_id` | int | 是 | 目标版本 ID |

---

## 3. 接口详情

### 3.1 创建 Agent

```
POST /api/v1/agents
```

- **权限**：`agent:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "售后客服助手",
  "description": "处理售后咨询",
  "type": "conversation",
  "model_id": 1,
  "config": {
    "model": { "modelId": 1, "temperature": 0.7, "maxTokens": 2048, "topP": 1 },
    "prompt": { "systemPrompt": "你是售后客服助手", "promptTemplateId": 1 },
    "rag": { "enabled": true, "knowledgeBaseIds": [1] },
    "tools": { "enabled": true, "toolIds": [1] },
    "advanced": { "welcomeMessage": "您好，请问有什么可以帮您？", "suggestedQuestions": ["如何退货", "物流查询"] }
  }
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "name": "售后客服助手",
    "description": "处理售后咨询",
    "type": "conversation",
    "status": "draft",
    "model_id": 1,
    "config": {
      "model": { "modelId": 1, "temperature": 0.7, "maxTokens": 2048, "topP": 1 },
      "prompt": { "systemPrompt": "你是售后客服助手", "promptTemplateId": 1 },
      "rag": { "enabled": true, "knowledgeBaseIds": [1] },
      "tools": { "enabled": true, "toolIds": [1] },
      "advanced": { "welcomeMessage": "您好，请问有什么可以帮您？", "suggestedQuestions": ["如何退货", "物流查询"] }
    },
    "success_rate": 0.0,
    "call_count_7d": 0,
    "version": "v0.1",
    "created_by": null,
    "created_at": "2026-12-03T10:00:00",
    "updated_at": "2026-12-03T10:00:00"
  }
}
```

**说明**

- 名称不要求唯一，允许重名。
- `model_id` 不校验模型是否存在。

---

### 3.2 Agent 列表

```
GET /api/v1/agents
```

- **权限**：`agent:list`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `name`、`description`）

**成功响应**：`PageResult<AgentRead>`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "name": "售后客服助手",
        "description": "处理售后咨询",
        "type": "conversation",
        "status": "active",
        "model_id": 1,
        "config": null,
        "success_rate": 98.5,
        "call_count_7d": 1200,
        "version": "v1.0",
        "created_by": null,
        "created_at": "2026-12-03T10:00:00",
        "updated_at": "2026-12-03T11:00:00"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

---

### 3.3 Agent 详情

```
GET /api/v1/agents/{agent_id}
```

- **权限**：`agent:read`

**成功响应**：`AgentRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 45001 | 200 | Agent 不存在 | ID 不存在 |

---

### 3.4 更新 Agent

```
PUT /api/v1/agents/{agent_id}
```

- **权限**：`agent:update`
- **Content-Type**：`application/json`

**请求体（字段均可选）**

```json
{
  "description": "处理售后与退款咨询",
  "config": {
    "model": { "modelId": 1, "temperature": 0.5 }
  }
}
```

**成功响应**：`AgentRead`

**业务规则**

- 仅更新非 `null` 字段。
- `config` 为**整体覆盖**（非深合并）：只传 `model` 时，原有 `prompt`/`rag`/`tools`/`advanced` 会丢失。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 45001 | 200 | Agent 不存在 | ID 不存在 |

---

### 3.5 删除 Agent

```
DELETE /api/v1/agents/{agent_id}
```

- **权限**：`agent:delete`

**成功响应**

```json
{ "code": 200, "message": "success", "data": null }
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 45001 | 200 | Agent 不存在 | ID 不存在 |

---

### 3.6 启动 Agent

```
POST /api/v1/agents/{agent_id}/start
```

- **权限**：`agent:run`
- **请求体**：无

**成功响应**：`AgentRead`（`status = active`）

**业务规则**

- 当前仅修改状态，未加载模型或建立连接。
- 已处于 `active` 时拒绝。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 45001 | 200 | Agent 不存在 | ID 不存在 |
| 45002 | 200 | Agent 已在运行中 | 当前 `status = active` |

---

### 3.7 停止 Agent

```
POST /api/v1/agents/{agent_id}/stop
```

- **权限**：`agent:run`
- **请求体**：无

**成功响应**：`AgentRead`（`status = inactive`）

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 45001 | 200 | Agent 不存在 | ID 不存在 |
| 45003 | 200 | Agent 已停止 | 当前 `status = inactive` |

---

### 3.8 发布版本

```
POST /api/v1/agents/{agent_id}/publish
```

- **权限**：`agent:publish`
- **Content-Type**：`application/json`

**请求体**

```json
{ "changelog": "调整模型温度" }
```

**成功响应**：`AgentRead`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "name": "售后客服助手",
    "description": "处理售后咨询",
    "type": "conversation",
    "status": "inactive",
    "model_id": 1,
    "config": { "model": { "modelId": 1, "temperature": 0.5 } },
    "success_rate": 0.0,
    "call_count_7d": 0,
    "version": "v0.2",
    "created_by": null,
    "created_at": "2026-12-03T10:00:00",
    "updated_at": "2026-12-03T10:30:00"
  }
}
```

**业务规则**

1. 版本号次版本递增（`v0.1 → v0.2`）。
2. 用当前 `config` 生成版本快照，旧版本 `is_current` 清除。
3. **发布后 `status` 置为 `inactive`**，需手动调用 `start` 才对外服务。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 45001 | 200 | Agent 不存在 | ID 不存在 |

---

### 3.9 版本列表

```
GET /api/v1/agents/{agent_id}/versions
```

- **权限**：`agent:read`

**成功响应**：`AgentVersionRead[]`（按 ID 倒序）

```json
{
  "code": 200,
  "message": "success",
  "data": [
    {
      "id": 2,
      "agent_id": 1,
      "version": "v0.2",
      "config": { "model": { "modelId": 1, "temperature": 0.5 } },
      "changelog": "调整模型温度",
      "is_current": true,
      "published_by": null,
      "published_at": "2026-12-03T10:30:00"
    }
  ]
}
```

> 未校验 Agent 是否存在，不存在的 ID 返回空数组 `[]`。

---

### 3.10 回滚版本

```
POST /api/v1/agents/{agent_id}/rollback
```

- **权限**：`agent:publish`
- **Content-Type**：`application/json`

**请求体**

```json
{ "version_id": 1 }
```

**成功响应**：`AgentRead`（`config` 与 `version` 恢复为目标版本）

**业务规则**

1. 目标版本必须属于该 Agent。
2. 用目标版本 `config` 覆盖当前配置，`version` 同步。
3. 清除其他版本 `is_current`，目标版本标记当前。
4. 不改变 `status`，不创建新版本记录。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 45001 | 200 | Agent 不存在 | Agent ID 不存在 |
| 45004 | 200 | 版本不存在 | `version_id` 不存在或不属于该 Agent |

---

## 4. 备注

- Agent 状态机：`draft → active`（start）→ `inactive`（stop / publish）→ `active`（再次 start）。
- 发布后自动停止是刻意设计（配置变更需重新启动生效），前端需提示。
- `config` 中的 `modelId`/`promptTemplateId`/`knowledgeBaseIds`/`toolIds` 均为自由字段，服务端不做引用完整性校验。
- 本模块无「测试对话/运行推理」接口。

---

## 5. 变更与复核

- **AI 复核**：10 个接口与 `src/modules/agent/api.py` 一致；字段对照 `src/modules/agent/schema.py`；状态机、版本递增、发布后置 `inactive`、错误码对照 `src/modules/agent/service.py`；版本列表无存在性校验已实读确认。
- **待确认**：`config` 更新采用整体覆盖（非合并）是否符合前端预期。
