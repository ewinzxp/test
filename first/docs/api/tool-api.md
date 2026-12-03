# 工具模块 API

> 路由前缀：`/api/v1/tools` · 接口数：8 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [Agent 模块](agent-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.3 / 7.2 |
| 代码位置 | `src/modules/tool/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 59 | POST | `/tools` | 注册工具 | `tool:create` |
| 60 | GET | `/tools` | 工具列表 | `tool:list` |
| 61 | GET | `/tools/{tool_id}` | 工具详情 | `tool:read` |
| 62 | PUT | `/tools/{tool_id}` | 更新工具 | `tool:update` |
| 63 | DELETE | `/tools/{tool_id}` | 删除工具 | `tool:delete` |
| 64 | POST | `/tools/{tool_id}/enable` | 启用工具 | `tool:enable` |
| 65 | POST | `/tools/{tool_id}/disable` | 禁用工具 | `tool:enable` |
| 66 | POST | `/tools/{tool_id}/test` | 测试工具 | `tool:test` |

---

## 2. 数据结构

### 2.1 ToolRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 工具 ID |
| `name` | string | 名称，唯一 |
| `description` | string \| null | 描述 |
| `type` | string | `builtin` / `http_api` / `custom_function` |
| `status` | string | `enabled` / `disabled` / `error`；新建为 `disabled` |
| `config` | object \| null | 工具配置（结构因类型而异） |
| `function_definition` | object \| null | OpenAI Function Calling 定义 |
| `call_count_7d` | int | 近 7 天调用次数 |
| `success_rate` | float | 成功率（%） |
| `avg_latency` | int | 平均延迟（ms） |
| `created_by` | string \| null | 创建者（当前为 `null`，GAP-6） |

### 2.2 FunctionDefinition（嵌套）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string | 是 | 函数名 |
| `description` | string | 是 | 函数说明 |
| `parameters` | object | 是 | JSON Schema 格式的参数定义 |

### 2.3 ToolCreate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string | 是 | 名称，唯一 |
| `description` | string \| null | 否 | 描述 |
| `type` | string | 是 | `builtin` / `http_api` / `custom_function` |
| `config` | object \| null | 否 | 工具配置 |
| `function_definition` | FunctionDefinition \| null | 否 | 函数定义 |

### 2.4 ToolUpdate（请求）

所有字段可选：`name`、`description`、`config`、`function_definition`。**`type` 不可修改**。

### 2.5 ToolTestRequest / ToolTestResponse

| 方向 | 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|---|
| 请求 | `input` | object | 是 | 测试输入参数 |
| 响应 | `success` | bool | — | 是否成功 |
| 响应 | `output` | object \| null | — | 输出结果 |
| 响应 | `error` | string \| null | — | 错误信息 |
| 响应 | `latency_ms` | int | — | 耗时（ms），默认 `0` |

---

## 3. 接口详情

### 3.1 注册工具

```
POST /api/v1/tools
```

- **权限**：`tool:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "weather_query",
  "description": "查询指定城市天气",
  "type": "http_api",
  "config": {
    "method": "GET",
    "url": "https://api.example.com/weather",
    "headers": { "Authorization": "Bearer xxx" }
  },
  "function_definition": {
    "name": "weather_query",
    "description": "查询指定城市天气",
    "parameters": {
      "type": "object",
      "properties": {
        "city": { "type": "string", "description": "城市名" }
      },
      "required": ["city"]
    }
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
    "name": "weather_query",
    "description": "查询指定城市天气",
    "type": "http_api",
    "status": "disabled",
    "config": {
      "method": "GET",
      "url": "https://api.example.com/weather",
      "headers": { "Authorization": "Bearer xxx" }
    },
    "function_definition": {
      "name": "weather_query",
      "description": "查询指定城市天气",
      "parameters": {
        "type": "object",
        "properties": { "city": { "type": "string", "description": "城市名" } },
        "required": ["city"]
      }
    },
    "call_count_7d": 0,
    "success_rate": 0.0,
    "avg_latency": 0,
    "created_by": null
  }
}
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 44001 | 200 | 工具 `<name>` 已存在 | 名称重复 |

---

### 3.2 工具列表

```
GET /api/v1/tools
```

- **权限**：`tool:list`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `name`、`description`）

**成功响应**：`PageResult<ToolRead>`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "name": "weather_query",
        "description": "查询指定城市天气",
        "type": "http_api",
        "status": "disabled",
        "config": null,
        "function_definition": null,
        "call_count_7d": 0,
        "success_rate": 0.0,
        "avg_latency": 0,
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

### 3.3 工具详情

```
GET /api/v1/tools/{tool_id}
```

- **权限**：`tool:read`

**成功响应**：`ToolRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 44002 | 200 | 工具不存在 | ID 不存在 |

---

### 3.4 更新工具

```
PUT /api/v1/tools/{tool_id}
```

- **权限**：`tool:update`
- **Content-Type**：`application/json`

**请求体（字段均可选）**

```json
{
  "description": "查询城市天气（含未来 3 天）",
  "config": { "method": "GET", "url": "https://api.example.com/v2/weather" }
}
```

**成功响应**：`ToolRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 44002 | 200 | 工具不存在 | ID 不存在 |

> 更新不做名称唯一性校验。

---

### 3.5 删除工具

```
DELETE /api/v1/tools/{tool_id}
```

- **权限**：`tool:delete`

**成功响应**

```json
{ "code": 200, "message": "删除成功", "data": null }
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 44002 | 200 | 工具不存在 | ID 不存在 |

---

### 3.6 启用工具

```
POST /api/v1/tools/{tool_id}/enable
```

- **权限**：`tool:enable`
- **请求体**：无

**成功响应**：`ToolRead`（`status = enabled`）

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 44002 | 200 | 工具不存在 | ID 不存在 |

> 幂等：已启用时再次调用仍返回 200。

---

### 3.7 禁用工具

```
POST /api/v1/tools/{tool_id}/disable
```

- **权限**：`tool:enable`
- **请求体**：无

**成功响应**：`ToolRead`（`status = disabled`）

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 44002 | 200 | 工具不存在 | ID 不存在 |

---

### 3.8 测试工具

```
POST /api/v1/tools/{tool_id}/test
```

- **权限**：`tool:test`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "input": { "city": "北京" }
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "success": true,
    "output": {
      "message": "测试成功",
      "input": { "city": "北京" }
    },
    "error": null,
    "latency_ms": 0
  }
}
```

**说明**

- 当前为**模拟实现**：不按 `type` 真正调用 HTTP/函数，固定回显输入并返回成功（GAP-5）。
- 异常分支返回 `success: false`、`error: "<原因>"`，HTTP 仍为 200。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 44002 | 200 | 工具不存在 | ID 不存在 |

---

## 4. 备注

- 工具启用/禁用共用 `tool:enable` 权限码。
- `config` 结构由前端与运行时约定，服务端仅原样存取，不做 schema 校验。
- 工具与 Agent 的关联通过 Agent `config.tools` 维护，删除工具不会自动从 Agent 配置中移除。

---

## 5. 变更与复核

- **AI 复核**：8 个接口与 `src/modules/tool/api.py` 一致；字段对照 `src/modules/tool/schema.py`；默认状态、去重、测试模拟与错误码对照 `src/modules/tool/service.py`。
- **待确认**：工具测试真实执行逻辑的排期。
