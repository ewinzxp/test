import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient, ApiError, tokenStorage } from '@/services/api/client'
import { getToasts } from '@/lib/notify'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  tokenStorage.set('test-token')
  // 避免 happy-dom 在 401 分支触发真实跳转
  window.history.replaceState(null, '', '/login')
})

afterEach(() => {
  vi.unstubAllGlobals()
  tokenStorage.remove()
})

describe('apiClient — 认证与授权传输语义（PRD 6.4.6 / 7.5）', () => {
  it('成功响应解包 data 字段', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ code: 200, message: 'success', data: { ok: 1 } })),
    )
    await expect(apiClient.get('/demo')).resolves.toEqual({ ok: 1 })
  })

  it('自动注入 Authorization: Bearer 令牌', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ code: 200, data: null }))
    vi.stubGlobal('fetch', fetchMock)
    await apiClient.get('/demo')
    const [, init] = fetchMock.mock.calls[0]
    expect((init as RequestInit).headers).toMatchObject({
      Authorization: 'Bearer test-token',
    })
  })

  it('业务码 403 → 全局提示「无权限」，不跳转登录，抛 ApiError(403)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          jsonResponse({ code: 403, message: '无权限执行此操作，需要权限：user:list', data: null }),
        ),
      ),
    )

    await expect(apiClient.get('/users')).rejects.toMatchObject({ code: 403 })
    await expect(apiClient.get('/users')).rejects.toBeInstanceOf(ApiError)
    expect(window.location.pathname).toBe('/login')
    expect(getToasts().some((t) => t.message.includes('user:list'))).toBe(true)
    expect(tokenStorage.get()).toBe('test-token')
  })

  it('业务码 4031-4035 抛 ApiError 但不触发全局 403 提示', async () => {
    for (const code of [4031, 4032, 4034, 4035]) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(jsonResponse({ code, message: `业务错误 ${code}`, data: null })),
      )
      await expect(apiClient.delete('/roles/2')).rejects.toMatchObject({ code })
    }
    expect(getToasts()).toHaveLength(0)
  })

  it('HTTP 401 → 清除令牌并抛 ApiError(401)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ detail: 'Not authenticated' }, 401)),
    )
    await expect(apiClient.get('/users')).rejects.toMatchObject({ code: 401 })
    expect(tokenStorage.get()).toBeNull()
  })

  it('HTTP 500 → 取后端 message 包装为 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ code: 500, message: '服务器内部错误' }, 500)),
    )
    await expect(apiClient.get('/users')).rejects.toMatchObject({
      code: 500,
      message: '服务器内部错误',
    })
  })
})
