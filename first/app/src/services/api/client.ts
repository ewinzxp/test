import { API_BASE } from '../config'
import { notify } from '@/lib/notify'

/** 携带后端业务码的 API 错误，供页面区分 403/4031/4032 等场景。 */
export class ApiError extends Error {
  code: number

  constructor(code: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

// Token 管理
export const tokenStorage = {
  get: () => localStorage.getItem('access_token'),
  set: (token: string) => localStorage.setItem('access_token', token),
  remove: () => localStorage.removeItem('access_token'),
}

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    const token = tokenStorage.get()
    if (token) headers['Authorization'] = `Bearer ${token}`
    return headers
  }

  private async handleResponse<T>(res: Response): Promise<T> {
    if (res.status === 401) {
      tokenStorage.remove()
      // 已在登录页时不再重复跳转
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
      throw new ApiError(401, '未登录或登录已过期')
    }

    const json = await res.json().catch(() => null)

    if (!res.ok) {
      throw new ApiError(
        json?.code ?? res.status,
        json?.message || `API Error: ${res.status}`,
      )
    }

    // 业务错误码
    if (json && json.code !== undefined && json.code !== 200 && json.code !== 0) {
      // PRD 7.5：403 全局提示「无权限」，不跳转登录
      if (json.code === 403) {
        notify(json.message || '无权限执行此操作', 'error')
      }
      throw new ApiError(json.code, json.message || '请求失败')
    }

    return json?.data !== undefined ? json.data : json
  }

  async get<T>(path: string, options?: { params?: Record<string, unknown> }): Promise<T> {
    // baseUrl 可能是相对路径（如 /api/v1），new URL 需要绝对地址，
    // 补上当前站点作为 base，保证相对路径与绝对路径都能解析。
    const url = new URL(`${this.baseUrl}${path}`, window.location.origin)
    if (options?.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value))
        }
      })
    }
    const res = await fetch(url.toString(), { headers: this.getHeaders() })
    return this.handleResponse<T>(res)
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    const isFormData = body instanceof FormData
    const headers = this.getHeaders()
    if (isFormData) delete headers['Content-Type'] // let browser set multipart boundary
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers,
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    })
    return this.handleResponse<T>(res)
  }

  async delete<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'DELETE',
      headers: this.getHeaders(),
    })
    return this.handleResponse<T>(res)
  }
}

export const apiClient = new ApiClient(API_BASE)
