import { beforeAll, describe, expect, it } from 'vitest'
import { ADMIN_TOKEN, ORIGIN, call, ensureBackend } from './helpers'

beforeAll(async () => {
  await ensureBackend()
})

describe('认证链路（真实后端）', () => {
  it('健康检查可用', async () => {
    const res = await fetch(`${ORIGIN}/health`)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok' })
  })

  it('GET /captcha 返回 4 位验证码 key 与 base64 图片', async () => {
    const res = await call('GET', '/captcha', { token: null })
    expect(res.status).toBe(200)
    expect(res.code).toBe(200)
    expect(typeof res.data.key).toBe('string')
    expect(res.data.image).toMatch(/^data:image\/png;base64,/)
  })

  it('错误验证码登录被拒绝（不签发令牌）', async () => {
    const res = await call('POST', '/auth/login', {
      token: null,
      body: {
        username: 'admin',
        password: '123456',
        captcha_key: 'not-exist',
        captcha_code: '0000',
      },
    })
    expect(res.code).not.toBe(200)
    expect(res.data).toBeNull()
  })

  it('未携带令牌访问受控接口 → HTTP 401', async () => {
    const res = await call('GET', '/users', { token: null })
    expect(res.status).toBe(401)
  })

  it('无效令牌访问受控接口 → HTTP 401', async () => {
    const res = await call('GET', '/users', { token: 'invalid.token.value' })
    expect(res.status).toBe(401)
  })

  it('有效令牌可访问 /users/me 并返回权限列表', async () => {
    const res = await call('GET', '/users/me')
    expect(res.status).toBe(200)
    expect(res.code).toBe(200)
    expect(res.data.username).toBe('admin')
    expect(res.data.permissions).toContain('*')
  })

  it('令牌在 Authorization 头中按 Bearer 传递', async () => {
    const res = await fetch(`${ORIGIN}/api/v1/users/me`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    })
    expect(res.status).toBe(200)
  })
})
