# 验证码模块 API

> 路由前缀：`/api/v1/captcha` · 接口数：2 · 状态：已实现

| 文档信息 | 内容 |
|---|---|
| 关联文档 | [API 总览](README.md) · [认证模块](auth-api.md) |
| 需求基线 | `docs/prd/PROJECT_PRD_V3.md` 6.1 F-1.1 |
| 代码位置 | `src/modules/captcha/` |

---

## 1. 接口一览

| # | 方法 | 路径 | 摘要 | 访问级别 |
|---:|---|---|---|---|
| 2 | GET | `/captcha` | 获取图形验证码 | 公开 |
| 3 | POST | `/captcha` | 校验验证码 | 公开 |

---

## 2. 数据结构

### 2.1 CaptchaRead（响应）

| 字段 | 类型 | 说明 |
|---|---|---|
| `key` | string | 验证码唯一标识（UUID，**不带** `captcha:` 前缀） |
| `image` | string | Base64 图片，格式 `data:image/png;base64,...` |

### 2.2 CaptchaVerifyRequest（请求）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `key` | string | 是 | `GET /captcha` 返回的 `key` |
| `code` | string | 是 | 用户输入的验证码（大小写不敏感） |

---

## 3. 接口详情

### 3.1 获取验证码

```
GET /api/v1/captcha
```

- **认证**：无需令牌
- **查询参数**：无

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": {
    "key": "550e8400-e29b-41d4-a716-446655440000",
    "image": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg..."
  }
}
```

**说明**

- 服务端生成 4 位字符（`A-Z0-9`，并将 `0→O`、`1→I`、`5→S` 防混淆）。
- 以 `captcha:<uuid>` 存入 Redis，TTL 300 秒。
- 同一 `key` 只能成功校验一次。

**示例**

```bash
curl -s http://127.0.0.1:8080/api/v1/captcha
```

---

### 3.2 校验验证码

```
POST /api/v1/captcha
```

- **认证**：无需令牌
- **Content-Type**：`application/json`

**请求体**

```json
{
  "key": "550e8400-e29b-41d4-a716-446655440000",
  "code": "A3BX"
}
```

**成功响应**

```json
{
  "code": 200,
  "message": "success",
  "data": true
}
```

**错误**

| code | HTTP | message | 触发条件 |
|---:|---:|---|---|
| 10001 | 200 | 验证码不存在或已过期 | Redis 中无此 key |
| 10002 | 200 | 验证码错误 | 值不匹配 |
| 422 | 422 | — | 请求体字段缺失或类型错误 |

> 校验接口主要用于联调/测试；登录接口内部会自动完成同样的校验，业务上无需先调用本接口。

---

## 4. 备注

- 本地开发使用 fakeredis（进程内存），重启服务后验证码全部失效。
- 验证码校验失败不会删除 key，可在 5 分钟内重试。

---

## 5. 变更与复核

- **AI 复核**：字段对照 `src/modules/captcha/schema.py`；生成规则、TTL、错误码对照 `src/modules/captcha/service.py`。
- **待确认**：无。
