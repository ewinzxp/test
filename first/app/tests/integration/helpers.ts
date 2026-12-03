/* eslint-disable @typescript-eslint/no-explicit-any -- 集成测试断言直接消费后端 JSON */
import { Buffer } from 'node:buffer'
import { createHmac } from 'node:crypto'

/**
 * 真实后端联调测试辅助。
 *
 * 前置条件：后端已在本机 8080 端口运行（`uvicorn src.main:app --port 8080`）。
 * 登录需要图形验证码，无法在无浏览器环境中自动识别，因此测试直接使用与
 * `src/utils/jwt_utils.py` 相同的 HS256 密钥签发令牌，走完整 HTTP 链路验证
 * 认证与授权。可通过 `VITE_TEST_JWT_SECRET` 覆盖密钥。
 */
export const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined) || 'http://localhost:8080/api/v1'
export const ORIGIN = new URL(API_BASE).origin

const JWT_SECRET =
  (import.meta.env.VITE_TEST_JWT_SECRET as string | undefined) ||
  '12af38e3ab85909849bfe0b89f89075d7677438a0f14c0304a46249ae513558d'

export interface ApiResult<T = any> {
  status: number
  code: number | null
  message: string | null
  data: T | null
  raw: unknown
}

function b64url(value: string): string {
  return Buffer.from(value).toString('base64url')
}

export function makeToken(userId: number, username = 'test'): string {
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = b64url(
    JSON.stringify({ sub: String(userId), username, exp: now + 1800, iat: now }),
  )
  const signature = createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url')
  return `${header}.${payload}.${signature}`
}

/** 种子超管账号 id=1（init_data.py 保证）。 */
export const ADMIN_TOKEN = makeToken(1, 'admin')

interface CallOptions {
  /** 传 null 表示不携带令牌（验证 401）。 */
  token?: string | null
  body?: unknown
  form?: FormData
}

export async function call<T = any>(
  method: string,
  path: string,
  options: CallOptions = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {}
  const token = options.token === undefined ? ADMIN_TOKEN : options.token
  if (token) headers.Authorization = `Bearer ${token}`

  let body: BodyInit | undefined
  if (options.form) {
    body = options.form
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }

  const res = await fetch(`${API_BASE}${path}`, { method, headers, body })
  const text = await res.text()
  let json: any = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  return {
    status: res.status,
    code: json?.code ?? null,
    message: json?.message ?? null,
    data: json?.data ?? null,
    raw: json ?? text,
  }
}

export async function ensureBackend(): Promise<void> {
  try {
    const res = await fetch(`${ORIGIN}/health`)
    if (!res.ok) throw new Error(`health ${res.status}`)
  } catch (error) {
    throw new Error(
      `后端不可达（${ORIGIN}）。请先启动：uvicorn src.main:app --host 127.0.0.1 --port 8080。原始错误：${String(error)}`,
    )
  }
}

export function unique(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`
}

export async function findUser(username: string): Promise<any | null> {
  const res = await call('GET', `/users/search?page=1&page_size=100&keyword=${encodeURIComponent(username)}`)
  const items: any[] = res.data?.items ?? []
  return items.find((u) => u.username === username) ?? null
}

export interface Actor {
  userId: number
  username: string
  roleId: number
  token: string
  cleanup: () => Promise<void>
}

/**
 * 以管理员身份创建「仅拥有指定权限」的临时角色 + 用户，并返回其令牌。
 * 用于验证 403 / 4035 等越权语义。
 */
export async function createActor(codes: string[]): Promise<Actor> {
  const name = unique('actor')
  const roleRes = await call('POST', '/roles', {
    body: { code: name, name: `联调角色 ${name}` },
  })
  if (roleRes.code !== 200) throw new Error(`创建临时角色失败：${roleRes.message}`)
  const roleId: number = roleRes.data.id

  const permsRes = await call('GET', '/permissions/')
  const ids = (permsRes.data as any[])
    .filter((p) => codes.includes(p.code))
    .map((p) => p.id)
  const bindRes = await call('PUT', `/roles/${roleId}/permissions`, {
    body: { permission_ids: ids },
  })
  if (bindRes.code !== 200) throw new Error(`绑定权限失败：${bindRes.message}`)

  const userRes = await call('POST', '/users', {
    body: {
      username: name,
      email: `${name}@integration.dev`,
      password: '123456',
      role_ids: [roleId],
    },
  })
  if (userRes.code !== 200) throw new Error(`创建临时用户失败：${userRes.message}`)
  const userId: number = userRes.data.id

  return {
    userId,
    username: name,
    roleId,
    token: makeToken(userId, name),
    cleanup: async () => {
      await call('DELETE', `/users/${userId}`)
      await call('DELETE', `/roles/${roleId}`)
    },
  }
}

/** 创建带指定角色的用户并返回 userId / token，用于即时生效测试。 */
export async function createUserWithRoles(roleIds: number[]) {
  const name = unique('member')
  const res = await call('POST', '/users', {
    body: {
      username: name,
      email: `${name}@integration.dev`,
      password: '123456',
      role_ids: roleIds,
    },
  })
  if (res.code !== 200) throw new Error(`创建用户失败：${res.message}`)
  return {
    userId: res.data.id as number,
    username: name,
    token: makeToken(res.data.id, name),
    cleanup: () => call('DELETE', `/users/${res.data.id}`),
  }
}

export async function getRoleByCode(code: string): Promise<any | null> {
  const res = await call('GET', '/roles/')
  return (res.data as any[]).find((r) => r.code === code) ?? null
}
