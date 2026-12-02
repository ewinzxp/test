/** RBAC 模块类型：镜像后端 Schema 与 PRD V3 7.4 契约。 */

export interface RbacPermission {
  id: number
  code: string
  name: string
  description: string | null
}

export interface RbacRole {
  id: number
  code: string
  name: string
  description: string | null
  permissions: RbacPermission[]
}

export interface RbacUser {
  id: number
  username: string
  email: string
  is_active: boolean
  is_superuser: boolean
  roles: RbacRole[]
}

/** GET /users/me：超管的 permissions 为 ["*"]。 */
export interface RbacCurrentUser extends RbacUser {
  permissions: string[]
}

export interface RbacPageResult<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface PageQuery {
  page?: number
  page_size?: number
  keyword?: string
}

export interface CreateUserPayload {
  username: string
  email: string
  password: string
  /** 可选角色；携带时后端要求 user:assign 权限。 */
  role_ids?: number[]
}

export interface CreateRolePayload {
  code: string
  name: string
  description?: string
}

export interface UpdateRolePayload {
  name?: string
  description?: string
}

export interface CreatePermissionPayload {
  code: string
  name: string
  description?: string
}

export interface UpdatePermissionPayload {
  name?: string
  description?: string
}

/** 与后端业务码一致的错误类型。 */
export class RbacError extends Error {
  code: number

  constructor(code: number, message: string) {
    super(message)
    this.name = 'RbacError'
    this.code = code
  }
}

export const RBAC_ERROR = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  BUILTIN_PROTECTED: 4031,
  SELF_DELETE: 4032,
  INVALID_PERMISSION: 4034,
  DELEGATION_DENIED: 4035,
} as const
