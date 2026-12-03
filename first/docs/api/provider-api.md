# 模型供应商模块 API

> 路由前缀：`/api/v1/providers` · 接口数：6 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [模型模块](model-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.3 / 7.2 |
| 代码位置 | `src/modules/provider/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 25 | POST | `/providers` | 创建供应商 | `provider:create` |
| 26 | GET | `/providers` | 供应商列表 | `provider:list` |
| 27 | GET | `/providers/{provider_id}` | 供应商详情 | `provider:read` |
| 28 | PUT | `/providers/{provider_id}` | 更新供应商 | `provider:update` |
| 29 | DELETE | `/providers/{provider_id}` | 删除供应商 | `provider:delete` |
| 30 | POST | `/providers/{provider_id}/test` | 测试连接 | `provider:test` |

---

## 2. 数据结构

### 2.1 ProviderRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 供应商 ID |
| `name` | string | 供应商名称，唯一 |
| `type` | string | 类型：`openai` / `anthropic` / `aliyun` / `azure` / `local` / `custom` |
| `status` | string | 连接状态：`connected` / `disconnected` / `error`；新建默认 `disconnected` |
| `endpoint` | string | API 端点地址 |
| `description` | string \| null | 描述 |
| `model_count` | int | 关联模型数量（当前实现恒为 `0`，见总览 GAP-7） |

> 响应**不包含** `api_key`。

### 2.2 ProviderCreate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string | 是 | 供应商名称，唯一 |
| `type` | string | 是 | 供应商类型 |
| `endpoint` | string | 是 | API 端点地址 |
| `api_key` | string \| null | 否 | API 密钥（仅写入，不返回） |
| `description` | string \| null | 否 | 描述 |

### 2.3 ProviderUpdate（请求）

所有字段可选：`name`、`type`、`endpoint`、`api_key`、`description`。

---

## 3. 接口详情

### 3.1 创建供应商

```
POST /api/v1/providers
```

- **权限**：`provider:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "OpenAI",
  "type": "openai",
  "endpoint": "https://api.openai.com/v1",
  "api_key": "sk-xxxxxxxx",
  "description": "OpenAI 官方接口"
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "name": "OpenAI",
    "type": "openai",
    "status": "disconnected",
    "endpoint": "https://api.openai.com/v1",
    "description": "OpenAI 官方接口",
    "model_count": 0
  }
}
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40001 | 200 | 供应商 `<name>` 已存在 | 名称重复 |
| 422 | 422 | — | 请求体校验失败 |

---

### 3.2 供应商列表

```
GET /api/v1/providers
```

- **权限**：`provider:list`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `name`、`type`）

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "name": "OpenAI",
        "type": "openai",
        "status": "connected",
        "endpoint": "https://api.openai.com/v1",
        "description": "OpenAI 官方接口",
        "model_count": 0
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

---

### 3.3 供应商详情

```
GET /api/v1/providers/{provider_id}
```

- **权限**：`provider:read`

**成功响应**：`ProviderRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40002 | 200 | 供应商不存在 | ID 不存在 |

---

### 3.4 更新供应商

```
PUT /api/v1/providers/{provider_id}
```

- **权限**：`provider:update`
- **Content-Type**：`application/json`

**请求体（字段均可选）**

```json
{
  "name": "OpenAI（生产）",
  "endpoint": "https://api.openai.com/v1",
  "api_key": "sk-yyyyyyyy",
  "description": "生产环境"
}
```

**成功响应**：`ProviderRead`

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40002 | 200 | 供应商不存在 | ID 不存在 |

> 更新时不做名称唯一性校验（仅创建时校验）。

---

### 3.5 删除供应商

```
DELETE /api/v1/providers/{provider_id}
```

- **权限**：`provider:delete`

**成功响应**

```json
{ "code": 200, "message": "删除成功", "data": null }
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40002 | 200 | 供应商不存在 | ID 不存在 |

> 模型中 `models.provider_id` 声明了 `ondelete="CASCADE"`，但本地 SQLite 未启用外键约束，实际不会级联删除模型（见总览 GAP / PRD R5）。

---

### 3.6 测试连接

```
POST /api/v1/providers/{provider_id}/test
```

- **权限**：`provider:test`
- **请求体**：无

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "success": true,
    "message": "连接成功",
    "latency_ms": 128
  }
}
```

**说明**

- 当前为**模拟实现**：不发起真实网络请求，固定把 `status` 置为 `connected` 并返回 `latency_ms: 128`。
- 异常分支会把 `status` 置为 `error`，返回 `{"success": false, "message": "连接失败: <原因>"}`（无 `latency_ms`）。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40002 | 200 | 供应商不存在 | ID 不存在 |

---

## 4. 备注

- `status` 只能由「测试连接」变更；创建/更新接口不接收 `status`。
- `model_count` 字段已定义但未计算，前端如需可改为调用 `GET /models?provider_id=<id>`。

---

## 5. 变更与复核

- **AI 复核**：6 个接口与 `src/modules/provider/api.py` 一致；字段对照 `src/modules/provider/schema.py`；默认状态、去重与测试逻辑对照 `src/modules/provider/service.py`；`api_key` 不回显已核对。
- **待确认**：`model_count` 与真实连接测试的实现排期。
