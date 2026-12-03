# 认证模块 API

> 路由前缀：`/api/v1/auth` · 接口数：1 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [验证码模块](captcha-api.md) · [用户模块](user-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.1 / 6.4.6 |
| 代码位置 | `src/modules/auth/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 访问级别 |
|---:|---|---|---|---|
| 1 | POST | `/auth/login` | 用户登录 | 公开 |

---

## 2. 数据结构

### 2.1 LoginRequest（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `username` | string | 是 | 用户名 |
| `password` | string | 是 | 明文密码，服务端 bcrypt 校验 |
| `captcha_key` | string | 是 | `GET /captcha` 返回的 `key`（UUID） |
| `captcha_code` | string | 是 | 用户输入的 4 位验证码，大小写不敏感 |

### 2.2 TokenResponse（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `access_token` | string | JWT 令牌 |
| `token_type` | string | 固定 `bearer` |

JWT 载荷：

| 声明 | 说明 |
|---|---|
| `sub` | 用户 ID（**字符串**） |
| `username` | 用户名 |
| `email` | 邮箱 |
| `iat` | 签发时间 |
| `exp` | 过期时间（签发后 30 分钟） |

---

## 3. 接口详情

### 3.1 用户登录

```
POST /api/v1/auth/login
```

- **认证**：无需令牌
- **Content-Type**：`application/json`

**请求体**

```json
{
  "username": "admin",
  "password": "123456",
  "captcha_key": "550e8400-e29b-41d4-a716-446655440000",
  "captcha_code": "A3BX"
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "bearer"
  }
}
```

**处理流程**

1. 校验验证码（Redis，5 分钟有效）；校验成功即删除验证码。
2. 按用户名查询用户。
3. 校验账号启用状态。
4. bcrypt 校验密码。
5. 更新 `last_login`。
6. 签发 JWT（30 分钟）。

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 10001 | 200 | 验证码不存在或已过期 | `captcha_key` 不存在 / 已过期 / 已使用 |
| 10002 | 200 | 验证码错误 | 验证码不匹配（校验失败时不会删除） |
| 10002 | 200 | 用户不存在 | 用户名不存在（与验证码错误**复用同一业务码**） |
| 10004 | 200 | 用户已被禁用 | `is_active = false` |
| 10003 | 200 | 密码错误 | bcrypt 校验失败 |
| 422 | 422 | — | 请求体字段缺失或类型错误（FastAPI 默认格式） |

**示例**

```bash
curl -s -X POST http://127.0.0.1:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"123456","captcha_key":"<key>","captcha_code":"<code>"}'
```

---

## 4. 备注

1. 登录接口本身**不返回**用户信息与权限列表，需再调用 `GET /users/me`。
2. 验证码错误时 Redis 中的验证码不会删除，可在有效期内重试；验证码过期需重新获取。
3. 业务码 `10002` 同时表示「验证码错误」和「用户不存在」，前端需结合文案区分，或后续拆分为独立码。
4. 令牌载荷不含权限；权限由 `GET /users/me` 与每次请求实时查库获得。

---

## 5. 变更与复核

- **AI 复核**：请求/响应字段对照 `src/modules/auth/schema.py`；错误码对照 `src/modules/auth/service.py` 与 `src/modules/captcha/service.py`；JWT 过期时间对照 `src/utils/jwt_utils.py`。
- **待确认**：`10002` 双语义是否为预期设计。
