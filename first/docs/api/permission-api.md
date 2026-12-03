# 权限模块 API

> 路由前缀：`/api/v1/permissions` · 接口数：6 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [角色模块](role-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.2 / 6.4.3 / 6.4.7 |
| 代码位置 | `src/modules/permission/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 19 | POST | `/permissions` | 创建权限 | `permission:create` |
| 20 | GET | `/permissions/search` | 分页搜索权限 | `permission:list` |
| 21 | GET | `/permissions/` | 权限列表 | `permission:list` |
| 22 | GET | `/permissions/{permission_id}` | 权限详情 | `permission:read` |
| 23 | PUT | `/permissions/{permission_id}` | 更新权限 | `permission:update` |
| 24 | DELETE | `/permissions/{permission_id}` | 删除权限 | `permission:delete` |

> `GET /permissions`（无尾斜杠）会先被 FastAPI 以 307 重定向到 `GET /permissions/`。

---

## 2. 数据结构

### 2.1 PermissionRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 权限 ID |
| `code` | string | 权限码，如 `user:list`，全局唯一 |
| `name` | string | 权限名称 |
| `description` | string \| null | 描述 |

### 2.2 PermissionCreate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `code` | string | 是 | 权限码，须符合 `^[a-z][a-z0-9-]*:(?:[a-z][a-z0-9-]*|\*)$` |
| `name` | string | 是 | 权限名称 |
| `description` | string \| null | 否 | 描述 |

**权限码规则**

- 模块名必须在 9 个白名单内：`user` `role` `permission` `provider` `model` `prompt` `knowledge` `tool` `agent`。
- 动作可自定义，但只有 PRD 7.2 映射表中的动作会被实际校验。
- `模块:*` 表示该模块全部动作；不存在 `*:*`。
- 非法示例：`User:Read`（大写）、`user-list`（无冒号）、`foo:bar`（模块不在白名单）。

### 2.3 PermissionUpdate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string \| null | 否 | 权限名称；空字符串会被忽略 |
| `description` | string \| null | 否 | 描述；空字符串会被忽略 |

> **`code` 不允许修改**。

---

## 3. 接口详情

### 3.1 创建权限

```
POST /api/v1/permissions
```

- **权限**：`permission:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "code": "agent:export",
  "name": "导出Agent",
  "description": "导出 Agent 配置"
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 66,
    "code": "agent:export",
    "name": "导出Agent",
    "description": "导出 Agent 配置"
  }
}
```

> 该动作码不在 PRD 7.2 的校验映射表中，因此不会拦截任何接口；若要新增受控动作，需同步在接口上声明。合法格式演示见上。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 4034 | 200 | 权限码格式不合法 | 不满足正则或模块不在白名单 |
| 4034 | 200 | 权限码已存在 | `code` 重复 |

---

### 3.2 分页搜索权限

```
GET /api/v1/permissions/search
```

- **权限**：`permission:list`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `code`、`name`）

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      { "id": 1, "code": "user:list", "name": "查看用户列表", "description": "查看用户列表" }
    ],
    "total": 65,
    "page": 1,
    "page_size": 10
  }
}
```

---

### 3.3 权限列表

```
GET /api/v1/permissions/
```

- **权限**：`permission:list`
- **查询参数**：无（默认取前 100 条）

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": [
    { "id": 1, "code": "user:list", "name": "查看用户列表", "description": "查看用户列表" },
    { "id": 2, "code": "user:read", "name": "查看用户详情", "description": "查看用户详情" }
  ]
}
```

> 内置 65 条权限码由 `seed_rbac.py` / Alembic 数据迁移幂等播种。

---

### 3.4 权限详情

```
GET /api/v1/permissions/{permission_id}
```

- **权限**：`permission:read`

**成功响应**：`PermissionRead`

```json
{
  "code": 200,
  "message": "success",
  "data": { "id": 1, "code": "user:list", "name": "查看用户列表", "description": "查看用户列表" }
}
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40003 | 200 | 权限不存在 | 权限 ID 不存在 |

---

### 3.5 更新权限

```
PUT /api/v1/permissions/{permission_id}
```

- **权限**：`permission:update`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "查看用户列表（含导出）",
  "description": "更新后的描述"
}
```

**成功响应**：`PermissionRead`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "code": "user:list",
    "name": "查看用户列表（含导出）",
    "description": "更新后的描述"
  }
}
```

**业务规则**

- 仅更新非空字段；空字符串/`null` 保持原值。
- 权限码不可修改。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40003 | 200 | 权限不存在 | 权限 ID 不存在 |

---

### 3.6 删除权限

```
DELETE /api/v1/permissions/{permission_id}
```

- **权限**：`permission:delete`

**成功响应**

```json
{ "code": 200, "message": "permission 删除成功", "data": null }
```

**业务规则**

1. 内置 65 条权限码一律拒绝删除（`4031`）。
2. 自定义权限被任意角色引用时拒绝删除，需先解除引用（`4031`）。
3. 未被引用的自定义权限可删除。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 40003 | 200 | 权限不存在 | 权限 ID 不存在 |
| 4031 | 200 | 内置权限 `<code>` 不允许删除 | 内置权限码 |
| 4031 | 200 | 该权限正被角色引用，请先解除引用 | 仍被角色引用 |

---

## 4. 备注

- 权限码全局唯一，创建前先查重再落库，避免触发数据库唯一约束导致 500。
- 内置权限码集合见 [API 总览 §2.6](README.md#26-权限码总表65-条--56-动作码--9-通配码)。
- 删除角色时会显式清理 `role_permissions`；删除权限不会主动清理引用（被引用时直接拒绝）。

---

## 5. 变更与复核

- **AI 复核**：6 个接口与 `src/modules/permission/api.py` 一致；字段对照 `src/modules/permission/schema.py`；校验、保护与错误码对照 `src/modules/permission/service.py`、`src/modules/rbac/permissions.py`。
- **待确认**：示例中的自定义权限码是否应限制为 9 个白名单模块内的动作（当前实现如此）。
