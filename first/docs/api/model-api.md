# 模型模块 API

> 路由前缀：`/api/v1/models` · 接口数：5 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [模型供应商模块](provider-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.3 / 7.2 |
| 代码位置 | `src/modules/model/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 31 | POST | `/models` | 添加模型 | `model:create` |
| 32 | GET | `/models` | 模型列表 | `model:list` |
| 33 | GET | `/models/{model_id}` | 模型详情 | `model:read` |
| 34 | PUT | `/models/{model_id}` | 更新模型 | `model:update` |
| 35 | DELETE | `/models/{model_id}` | 删除模型 | `model:delete` |

---

## 2. 数据结构

### 2.1 ModelRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 数据库主键 |
| `name` | string | 显示名称 |
| `model_id` | string | 模型标识符（如 `gpt-4`），唯一 |
| `provider_id` | int | 所属供应商 ID |
| `provider_name` | string | 供应商名称；未关联时为 `""` |
| `capabilities` | string[] | 能力标签，如 `["function_call","vision"]` |
| `context_length` | int | 上下文窗口大小（token） |
| `status` | string | `available` / `unavailable` / `rate_limited`；新建默认 `available` |
| `input_price` | float | 输入价格（每 1K tokens） |
| `output_price` | float | 输出价格（每 1K tokens） |
| `currency` | string | 货币单位，默认 `USD` |
| `is_default` | bool | 是否默认模型 |
| `description` | string \| null | 描述 |

### 2.2 ModelCreate（请求）

| 字段 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `name` | string | 是 | — | 显示名称 |
| `model_id` | string | 是 | — | 模型标识符，唯一 |
| `provider_id` | int | 是 | — | 所属供应商 ID |
| `capabilities` | string[] | 否 | `[]` | 能力标签 |
| `context_length` | int | 否 | `4096` | 上下文窗口 |
| `input_price` | float | 否 | `0` | 输入价格 |
| `output_price` | float | 否 | `0` | 输出价格 |
| `currency` | string | 否 | `USD` | 货币单位 |
| `is_default` | bool | 否 | `false` | 是否默认模型 |
| `description` | string \| null | 否 | — | 描述 |

### 2.3 ModelUpdate（请求）

所有字段可选：`name`、`capabilities`、`context_length`、`status`、`input_price`、`output_price`、`currency`、`is_default`、`description`。

> `model_id` 与 `provider_id` **不可修改**；`status` 仅在更新时可用。

---

## 3. 接口详情

### 3.1 添加模型

```
POST /api/v1/models
```

- **权限**：`model:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "GPT-4",
  "model_id": "gpt-4",
  "provider_id": 1,
  "capabilities": ["function_call", "vision", "streaming"],
  "context_length": 8192,
  "input_price": 0.03,
  "output_price": 0.06,
  "currency": "USD",
  "is_default": true,
  "description": "OpenAI GPT-4"
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "name": "GPT-4",
    "model_id": "gpt-4",
    "provider_id": 1,
    "provider_name": "OpenAI",
    "capabilities": ["function_call", "vision", "streaming"],
    "context_length": 8192,
    "status": "available",
    "input_price": 0.03,
    "output_price": 0.06,
    "currency": "USD",
    "is_default": true,
    "description": "OpenAI GPT-4"
  }
}
```

**业务规则**

- `is_default = true` 时，会先把其他模型的 `is_default` 置为 `false`。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 41001 | 200 | 模型 `<model_id>` 已存在 | `model_id` 重复 |
| 41002 | 200 | 供应商不存在 | `provider_id` 无效 |
| 422 | 422 | — | 请求体校验失败 |

---

### 3.2 模型列表

```
GET /api/v1/models
```

- **权限**：`model:list`
- **查询参数**

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `page` | int | 否 | `1` | 页码 |
| `page_size` | int | 否 | `10` | 每页条数（1~100） |
| `keyword` | string | 否 | — | 匹配 `name`、`model_id` |
| `provider_id` | int | 否 | — | 按供应商筛选 |

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "name": "GPT-4",
        "model_id": "gpt-4",
        "provider_id": 1,
        "provider_name": "OpenAI",
        "capabilities": ["function_call", "vision", "streaming"],
        "context_length": 8192,
        "status": "available",
        "input_price": 0.03,
        "output_price": 0.06,
        "currency": "USD",
        "is_default": true,
        "description": "OpenAI GPT-4"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

> **筛选模式差异**：传入 `provider_id` 时，走的是「按供应商全量查询」，返回的 `page` 固定为 `1`、`page_size` 等于结果条数，忽略分页与关键词参数。

---

### 3.3 模型详情

```
GET /api/v1/models/{model_id}
```

- **权限**：`model:read`

**路径参数**：`model_id`（int，数据库主键，**不是**字符串模型标识符）

**成功响应**：`ModelRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 41003 | 200 | 模型不存在 | 主键不存在 |

---

### 3.4 更新模型

```
PUT /api/v1/models/{model_id}
```

- **权限**：`model:update`
- **Content-Type**：`application/json`

**请求体（字段均可选）**

```json
{
  "name": "GPT-4 Turbo",
  "capabilities": ["function_call", "vision", "streaming", "json_mode"],
  "context_length": 128000,
  "status": "available",
  "input_price": 0.01,
  "output_price": 0.03,
  "is_default": true
}
```

**成功响应**：`ModelRead`

**业务规则**

- 仅更新非 `null` 字段。
- `is_default = true` 时取消其他模型的默认标记。
- 修改 `status` 为 `unavailable` 可临时下线模型。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 41003 | 200 | 模型不存在 | 主键不存在 |

---

### 3.5 删除模型

```
DELETE /api/v1/models/{model_id}
```

- **权限**：`model:delete`

**成功响应**

```json
{ "code": 200, "message": "删除成功", "data": null }
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 41003 | 200 | 模型不存在 | 主键不存在 |

> 引用该模型的 Agent（`agents.model_id`）在 SQLite 下不会自动置空，需自行处理。

---

## 4. 备注

- 路径参数 `model_id` 是数据库主键；业务唯一标识是请求/响应中的字符串字段 `model_id`，两者同名但含义不同，调用时注意区分。
- 供应商删除不会级联删除模型（SQLite 外键未启用），可能出现 `provider_id` 悬空的模型。

---

## 5. 变更与复核

- **AI 复核**：5 个接口与 `src/modules/model/api.py` 一致；字段与默认值对照 `src/modules/model/schema.py`、`src/modules/model/model.py`；默认模型互斥与错误码对照 `src/modules/model/service.py`；筛选模式分页差异已实读代码确认。
- **待确认**：按供应商筛选时忽略分页是否符合预期。
