# 用户模块 API

> 路由前缀：`/api/v1/users` · 接口数：8 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [角色模块](role-api.md) · [认证模块](auth-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.2 / 6.4.5 / 7.2 |
| 代码位置 | `src/modules/user/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 权限 |
|---:|---|---|---|---|
| 4 | POST | `/users` | 创建用户 | `user:create`（带 `role_ids` 另需 `user:assign`） |
| 5 | GET | `/users/search` | 分页搜索用户 | `user:list` |
| 6 | GET | `/users/me` | 当前登录用户（含权限） | 仅需登录 |
| 7 | GET | `/users` | 用户列表（offset/limit） | `user:list` |
| 8 | GET | `/users/{user_id}` | 用户详情（含角色） | `user:read` |
| 9 | GET | `/users/{user_id}/roles` | 用户角色列表 | `user:read` |
| 10 | PUT | `/users/{user_id}/roles` | 分配用户角色 | `user:assign` |
| 11 | DELETE | `/users/{user_id}` | 删除用户 | `user:delete` |

---

## 2. 数据结构

### 2.1 UserCreate（请求）

| 字段 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `username` | string | 是 | — | 用户名，全局唯一 |
| `email` | string(email) | 是 | — | 邮箱，全局唯一 |
| `password` | string | 是 | — | 明文密码，服务端 bcrypt 哈希 |
| `role_ids` | int[] \| null | 否 | `null` | 创建时绑定的角色 ID；为空表示不绑定任何角色 |

### 2.2 UserAssignRoles（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `role_ids` | int[] | 是 | 目标角色 ID 列表；**整体替换**用户现有角色 |

### 2.3 UserRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 用户 ID |
| `username` | string | 用户名 |
| `email` | string | 邮箱 |
| `is_active` | bool | 是否启用 |

### 2.4 UserMeRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 用户 ID |
| `username` | string | 用户名 |
| `email` | string | 邮箱 |
| `is_active` | bool | 是否启用 |
| `is_superuser` | bool | 是否超级管理员 |
| `permissions` | string[] | 有效权限码；超管为 `["*"]` |

### 2.5 UserWithRolesRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | int | 用户 ID |
| `username` | string | 用户名 |
| `email` | string | 邮箱 |
| `is_active` | bool | 是否启用 |
| `roles` | [RoleRead](role-api.md#21-roleread响应)[] | 角色列表，每个角色含 `permissions` 详情 |

> 下文示例中的 `permissions` 为节选，实际返回角色的完整权限集合。

---

## 3. 接口详情

### 3.1 创建用户

```
POST /api/v1/users
```

- **权限**：`user:create`；若 `role_ids` 非空，另需 `user:assign`
- **Content-Type**：`application/json`

**请求体**

```json
{
  "username": "zhangsan",
  "email": "zhangsan@example.com",
  "password": "123456",
  "role_ids": [3]
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 12,
    "username": "zhangsan",
    "email": "zhangsan@example.com",
    "is_active": true
  }
}
```

**业务规则**

1. `role_ids` 为空/不传：创建纯账号，**无任何角色、无业务权限**（最小权限原则）。
2. `role_ids` 非空：校验全部角色存在，逐条绑定。
3. 非超管在 `role_ids` 中包含内置 `admin` 角色时拒绝（`4035`）。
4. 用户名/邮箱重复校验在任何写入之前完成，失败不落库。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 403 | 200 | 无权限执行此操作，需要权限：user:create | 缺少 `user:create` |
| 4035 | 200 | 创建用户并分配角色需要 user:assign 权限 | 带 `role_ids` 但无 `user:assign` |
| 400 | 200 | 用户名已存在 | `username` 重复 |
| 400 | 200 | 邮箱已存在 | `email` 重复 |
| 30002 | 200 | 有部分角色不存在 | `role_ids` 含无效 ID |
| 4035 | 200 | 只有超级管理员可以分配 admin 角色 | 非超管绑定 `admin` |
| 422 | 422 | — | 请求体校验失败（如邮箱格式错误） |

---

### 3.2 分页搜索用户

```
GET /api/v1/users/search
```

- **权限**：`user:list`
- **查询参数**

| 参数 | 类型 | 必填 | 默认值 | 约束 | 说明 |
|---|---|---|---|---|---|
| `page` | int | 否 | `1` | `>= 1` | 页码 |
| `page_size` | int | 否 | `10` | `1 ~ 100` | 每页条数 |
| `keyword` | string | 否 | — | — | 模糊匹配 `username`、`email` |

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      { "id": 1, "username": "admin", "email": "admin@example.com", "is_active": true }
    ],
    "total": 1,
    "page": 1,
    "page_size": 10
  }
}
```

**错误**：仅 401 / 403。

---

### 3.3 获取当前登录用户

```
GET /api/v1/users/me
```

- **权限**：仅需登录（无权限码）
- **查询参数**：无

**成功响应（超管）**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.com",
    "is_active": true,
    "is_superuser": true,
    "permissions": ["*"]
  }
}
```

**成功响应（普通用户，权限为角色并集、去重、排序）**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 12,
    "username": "zhangsan",
    "email": "zhangsan@example.com",
    "is_active": true,
    "is_superuser": false,
    "permissions": ["knowledge:list", "knowledge:read", "user:list"]
  }
}
```

**错误**：401（认证失败）。

> 前端可在登录后调用本接口缓存权限，用于界面显隐；但**服务端仍逐请求判定**，前端显隐不构成安全边界。

---

### 3.4 用户列表（offset/limit）

```
GET /api/v1/users
```

- **权限**：`user:list`
- **查询参数**

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `offset` | int | 否 | `0` | 偏移量 |
| `limit` | int | 否 | `100` | 返回条数 |

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": [
    { "id": 1, "username": "admin", "email": "admin@example.com", "is_active": true }
  ]
}
```

> 本接口返回**数组**而非 `PageResult`，与分页接口风格不统一（见总览 GAP-8）。

---

### 3.5 用户详情（含角色）

```
GET /api/v1/users/{user_id}
```

- **权限**：`user:read`

**路径参数**

| 参数 | 类型 | 说明 |
|---|---|---|
| `user_id` | int | 用户 ID |

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 12,
    "username": "zhangsan",
    "email": "zhangsan@example.com",
    "is_active": true,
    "roles": [
      {
        "id": 3,
        "code": "viewer",
        "name": "只读用户",
        "description": "全部模块只读",
        "permissions": [
          { "id": 11, "code": "agent:list", "name": "查看Agent列表", "description": "查看Agent列表" }
        ]
      }
    ]
  }
}
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 404 | 200 | 用户不存在 | 用户 ID 不存在 |

---

### 3.6 用户角色列表

```
GET /api/v1/users/{user_id}/roles
```

- **权限**：`user:read`

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": [
    {
      "id": 3,
      "code": "viewer",
      "name": "只读用户",
      "description": "全部模块只读",
      "permissions": []
    }
  ]
}
```

> 当前实现未对不存在的用户做存在性校验，可能返回 HTTP 500（见总览 GAP-9）。

---

### 3.7 分配用户角色

```
PUT /api/v1/users/{user_id}/roles
```

- **权限**：`user:assign`
- **Content-Type**：`application/json`

**路径参数**

| 参数 | 类型 | 说明 |
|---|---|---|
| `user_id` | int | 用户 ID |

**请求体**

```json
{ "role_ids": [1, 3] }
```

**成功响应**：`UserWithRolesRead`（完整替换后的用户与角色）

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "id": 12,
    "username": "zhangsan",
    "email": "zhangsan@example.com",
    "is_active": true,
    "roles": [
      { "id": 1, "code": "admin", "name": "管理员", "description": "系统管理员，拥有全部权限", "permissions": [] },
      { "id": 3, "code": "viewer", "name": "只读用户", "description": "全部模块只读", "permissions": [] }
    ]
  }
}
```

**业务规则**

1. **整体替换**：传入列表即最终角色集合，传空数组表示撤销全部角色。
2. 分配或**撤销**内置 `admin` 角色均仅限超管（分配前后集合只要出现 `admin` 即校验）。
3. 权限变更下一请求立即生效，无需重新登录。
4. 允许把角色分配给自己（需具备 `user:assign`）。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 30001 | 200 | 用户不存在 | 用户 ID 不存在 |
| 30002 | 200 | 有部分角色不存在 | `role_ids` 含无效 ID |
| 4035 | 200 | 只有超级管理员可以分配 admin 角色 | 非超管涉及 `admin` 角色（授予或撤销） |

---

### 3.8 删除用户

```
DELETE /api/v1/users/{user_id}
```

- **权限**：`user:delete`

**成功响应**

```json
{ "code": 200, "message": "success", "data": null }
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 4032 | 200 | 不能删除当前登录账号 | 目标 ID 等于当前登录用户 ID |

> 删除不存在的用户仍返回成功（`DELETE ... WHERE id = ?` 无匹配即 0 行，幂等）。

---

## 4. 备注

1. 新建用户默认无角色、无业务权限，登录后只能访问 `GET /users/me` 与公开接口。
2. 无 `PUT /users/{id}`，无法通过 API 修改资料、重置密码或启用/禁用账号（GAP-1）。
3. 删除用户仅删除 `users` 行；本地 SQLite 默认未启用外键，`user_roles` 关联行不会被级联清理（R5），需另行处理。
4. 提权边界：同时持有 `user:assign` + `role:assign` 者可自建角色并给自己授满权限，本期接受（PRD R4）。

---

## 5. 变更与复核

- **AI 复核**：8 个接口与 `src/modules/user/api.py` 一一对应；字段对照 `src/modules/user/schema.py`；错误码与委派规则对照 `src/modules/user/service.py`；自删保护对照 `api.py` 与 `core/exceptions.py`。
- **待确认**：`GET /users/{id}/roles` 对不存在用户返回 500 是否修复；`GET /users` 是否改为统一分页。
