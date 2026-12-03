# 角色模块 API

> 路由前缀：`/api/v1/roles` · 接口数：7 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [权限模块](permission-api.md) · [用户模块](user-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.2 / 6.4.4 / 6.4.7 |
| 代码位置 | `src/modules/role/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 12 | POST | `/roles` | 创建角色 | `role:create` |
| 13 | GET | `/roles/search` | 分页搜索角色 | `role:list` |
| 14 | GET | `/roles/` | 角色列表（含权限） | `role:list` |
| 15 | GET | `/roles/{role_id}` | 角色详情 | `role:read` |
| 16 | PUT | `/roles/{role_id}` | 更新角色 | `role:update` |
| 17 | DELETE | `/roles/{role_id}` | 删除角色 | `role:delete` |
| 18 | PUT | `/roles/{role_id}/permissions` | 分配角色权限 | `role:assign` |

> `GET /roles`（无尾斜杠）会先被 FastAPI 以 307 重定向到 `GET /roles/`。

---

## 2. 数据结构

### 2.1 RoleRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 角色 ID |
| `code` | string | 角色编码，全局唯一，创建后不可修改 |
| `name` | string | 角色名称 |
| `description` | string \| null | 描述 |
| `permissions` | [PermissionRead](permission-api.md#21-permissionread响应)[] | 角色拥有的权限列表（详情/列表接口填充，创建/更新接口默认空数组） |

> 下文示例中的 `permissions` 为节选，实际返回角色的完整权限集合。

### 2.2 RoleCreate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `code` | string | 是 | 角色编码；内置 `admin`/`operator`/`viewer` 为系统保留 |
| `name` | string | 是 | 角色名称 |
| `description` | string \| null | 否 | 描述 |

### 2.3 RoleUpdate（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `name` | string \| null | 否 | 角色名称；空字符串会被忽略 |
| `description` | string \| null | 否 | 描述；空字符串会被忽略 |

> **`code` 不在更新字段中**，内置与自定义角色的编码均不可修改。

### 2.4 RoleAssignPermissions（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `permission_ids` | int[] | 是 | 权限 ID 列表；**整体替换**角色现有权限 |

---

## 3. 接口详情

### 3.1 创建角色

```
POST /api/v1/roles
```

- **权限**：`role:create`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "code": "auditor",
  "name": "审计员",
  "description": "只读审计角色"
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 4,
    "code": "auditor",
    "name": "审计员",
    "description": "只读审计角色",
    "permissions": []
  }
}
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 4031 | 200 | 角色编码为系统保留，不可创建 | `code` ∈ {`admin`,`operator`,`viewer`} |
| 400 | 200 | 角色 `<code>-<name>` 已经存在 | `code` 重复 |
| 422 | 422 | — | 请求体校验失败 |

---

### 3.2 分页搜索角色

```
GET /api/v1/roles/search
```

- **权限**：`role:list`
- **查询参数**：`page`（默认 1）、`page_size`（默认 10，1~100）、`keyword`（匹配 `name`、`code`）

**成功响应**：`PageResult<RoleRead>`，`items[].permissions` 已填充。

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "code": "admin",
        "name": "管理员",
        "description": "系统管理员，拥有全部权限",
        "permissions": [
          { "id": 1, "code": "user:list", "name": "查看用户列表", "description": "查看用户列表" }
        ]
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

---

### 3.3 角色列表

```
GET /api/v1/roles/
```

- **权限**：`role:list`
- **查询参数**：无（`get_all` 默认取前 100 条）

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": [
    {
      "id": 1,
      "code": "admin",
      "name": "管理员",
      "description": "系统管理员，拥有全部权限",
      "permissions": [
        { "id": 1, "code": "user:list", "name": "查看用户列表", "description": "查看用户列表" }
      ]
    }
  ]
}
```

---

### 3.4 角色详情

```
GET /api/v1/roles/{role_id}
```

- **权限**：`role:read`

**路径参数**：`role_id`（int）

**成功响应**：`RoleRead`，`permissions` 为完整权限对象列表。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 400 | 200 | 角色 `<role_id>` 不存在 | 角色不存在 |

---

### 3.5 更新角色

```
PUT /api/v1/roles/{role_id}
```

- **权限**：`role:update`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "name": "高级审计员",
  "description": "更新后的描述"
}
```

**成功响应**：`RoleRead`

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 4,
    "code": "auditor",
    "name": "高级审计员",
    "description": "更新后的描述",
    "permissions": []
  }
}
```

**业务规则**

- 仅更新非空字段；传入 `null` 或空字符串保持原值。
- 内置角色的 `name` / `description` **允许**修改。
- `code` 不可修改。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 400 | 200 | 角色 `<role_id>` 不存在 | 角色不存在 |

---

### 3.6 删除角色

```
DELETE /api/v1/roles/{role_id}
```

- **权限**：`role:delete`

**成功响应**

```json
{ "code": 200, "message": "success", "data": null }
```

**业务规则**

1. 内置角色（`admin`/`operator`/`viewer`）一律拒绝删除（`4031`）。
2. 删除前**显式清理** `role_permissions` 与 `user_roles` 关联行（SQLite 默认未启用外键，CASCADE 不生效）。
3. 删除后，持有该角色的用户下次请求即失去对应权限。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 400 | 200 | 角色 `<role_id>` 不存在 | 角色不存在 |
| 4031 | 200 | 内置角色 `<code>` 不允许删除 | 内置角色 |

---

### 3.7 分配角色权限

```
PUT /api/v1/roles/{role_id}/permissions
```

- **权限**：`role:assign`
- **Content-Type**：`application/json`

**请求体**

```json
{ "permission_ids": [1, 2, 3, 8] }
```

**成功响应**：`RoleRead`（含替换后的权限列表）

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 3,
    "code": "viewer",
    "name": "只读用户",
    "description": "全部模块只读",
    "permissions": [
      { "id": 1, "code": "user:list", "name": "查看用户列表", "description": "查看用户列表" },
      { "id": 2, "code": "user:read", "name": "查看用户详情", "description": "查看用户详情" }
    ]
  }
}
```

**业务规则**

1. **整体替换**：传入列表即最终权限集合，空数组表示清空。
2. 内置 `admin` 角色的权限集合锁定为全量，任何修改均拒绝（`4031`）。
3. `operator` / `viewer` 允许修改权限集合。
4. 变更即时生效，无需重新登录。
5. 传入不存在或重复的权限 ID 时拒绝。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 400 | 200 | 角色 `<role_id>` 不存在 | 角色不存在 |
| 4031 | 200 | 内置角色 admin 的权限集合不允许修改 | 目标为 `admin` |
| 400 | 200 | 权限 ID 列表中包含无效 ID | 含不存在/重复的权限 ID |

---

## 4. 备注

- 内置角色可变性：`admin` 仅可改 `name`/`description`；`operator`/`viewer` 还可改权限集合；三者均不可删除、不可改 `code`。
- 角色编码为系统保留值，不可创建同名内置角色。
- 删除角色需同时考虑该角色是否仍被用户引用；当前实现直接清理关联，被删除角色上的授权立即失效。

---

## 5. 变更与复核

- **AI 复核**：7 个接口与 `src/modules/role/api.py` 一致；字段对照 `src/modules/role/schema.py`；保护规则与关联清理对照 `src/modules/role/service.py`；内置角色集合对照 `src/modules/rbac/constants.py`。
- **待确认**：角色不存在/重复当前使用业务码 `400`（默认值），是否计划细分专用码。
