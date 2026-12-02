import { hasPermission, isBuiltinRole, validatePermissionCode } from '@/lib/rbac'
import {
  RBAC_ERROR,
  RbacError,
  type CreatePermissionPayload,
  type CreateRolePayload,
  type CreateUserPayload,
  type PageQuery,
  type RbacCurrentUser,
  type RbacPageResult,
  type RbacPermission,
  type RbacRole,
  type RbacUser,
  type UpdatePermissionPayload,
  type UpdateRolePayload,
} from '../types/rbac'
import {
  BUILTIN_PERMISSION_CODES,
  createRbacSeed,
  type RbacSeedData,
} from './data/rbac'

/**
 * RBAC Mock 服务。
 *
 * 行为与 PRD V3 6.4 / 7.2 对齐：
 * - 默认以超管 admin（id=1）身份操作，可被测试切换
 * - 认证失败 401；授权失败 403；内置数据保护 4031；删除自己 4032；
 *   权限码非法/重复 4034；委派越界 4035
 * - 所有列表接口返回后端分页结构 { items, total, page, page_size }
 */

let store: RbacSeedData = createRbacSeed()
let actorId: number | null = 1
let latencyMs = 120

const delay = () => new Promise((resolve) => setTimeout(resolve, latencyMs))
const clone = <T>(value: T): T => structuredClone(value)

/** 仅测试使用：重置数据、切换操作者、关闭模拟延迟。 */
export function __resetMockRbac(): void {
  store = createRbacSeed()
  actorId = 1
  latencyMs = 120
}

export function __setMockActor(userId: number | null): void {
  actorId = userId
}

export function __setMockLatency(ms: number): void {
  latencyMs = ms
}

export function __getMockStore(): RbacSeedData {
  return store
}

function currentActor(): RbacUser | null {
  if (actorId === null) return null
  return store.users.find((u) => u.id === actorId) || null
}

function requireActor(): RbacUser {
  const actor = currentActor()
  if (!actor || !actor.is_active) {
    throw new RbacError(RBAC_ERROR.UNAUTHORIZED, '未登录或登录已过期')
  }
  return actor
}

function actorPermissionCodes(actor: RbacUser): Set<string> {
  const codes = new Set<string>()
  for (const role of actor.roles) {
    for (const permission of role.permissions) codes.add(permission.code)
  }
  return codes
}

function requirePermission(required: string): RbacUser {
  const actor = requireActor()
  if (actor.is_superuser) return actor
  if (!hasPermission(actorPermissionCodes(actor), required)) {
    throw new RbacError(
      RBAC_ERROR.FORBIDDEN,
      `无权限执行此操作，需要权限：${required}`,
    )
  }
  return actor
}

function isActorSuperuser(actor: RbacUser): boolean {
  return actor.is_superuser
}

function ensureAssignAdminRoleAllowed(actor: RbacUser, roleIds: number[]): void {
  const assignsAdmin = roleIds.some((id) => store.roles.find((r) => r.id === id)?.code === 'admin')
  if (assignsAdmin && !isActorSuperuser(actor)) {
    throw new RbacError(
      RBAC_ERROR.DELEGATION_DENIED,
      '仅超级管理员可以分配内置 admin 角色',
    )
  }
}

function paginate<T>(items: T[], query?: PageQuery): RbacPageResult<T> {
  const page = Math.max(1, query?.page || 1)
  const pageSize = Math.max(1, query?.page_size || 10)
  const start = (page - 1) * pageSize
  return {
    items: clone(items.slice(start, start + pageSize)),
    total: items.length,
    page,
    page_size: pageSize,
  }
}

function findUser(id: number): RbacUser {
  const user = store.users.find((u) => u.id === id)
  if (!user) throw new RbacError(404, '用户不存在')
  return user
}

function findRole(id: number): RbacRole {
  const role = store.roles.find((r) => r.id === id)
  if (!role) throw new RbacError(404, '角色不存在')
  return role
}

function findPermission(id: number): RbacPermission {
  const permission = store.permissions.find((p) => p.id === id)
  if (!permission) throw new RbacError(404, '权限不存在')
  return permission
}

function userPermissions(user: RbacUser): string[] {
  if (user.is_superuser) return ['*']
  const codes = new Set<string>()
  for (const role of user.roles) {
    for (const permission of role.permissions) codes.add(permission.code)
  }
  return [...codes].sort()
}

export const mockRbacService = {
  // ---------- 用户 ----------
  async listUsers(query?: PageQuery): Promise<RbacPageResult<RbacUser>> {
    requirePermission('user:list')
    await delay()
    const keyword = query?.keyword?.trim().toLowerCase()
    let users = [...store.users]
    if (keyword) {
      users = users.filter(
        (u) =>
          u.username.toLowerCase().includes(keyword) ||
          u.email.toLowerCase().includes(keyword),
      )
    }
    return paginate(users, query)
  },

  async getUser(id: number): Promise<RbacUser> {
    requirePermission('user:read')
    await delay()
    return clone(findUser(id))
  },

  async createUser(payload: CreateUserPayload): Promise<RbacUser> {
    const actor = requirePermission('user:create')
    const roleIds = payload.role_ids ?? []
    if (roleIds.length > 0) {
      if (!hasPermission(actorPermissionCodes(actor), 'user:assign') && !actor.is_superuser) {
        throw new RbacError(
          RBAC_ERROR.DELEGATION_DENIED,
          '创建用户并分配角色需要权限：user:assign',
        )
      }
      ensureAssignAdminRoleAllowed(actor, roleIds)
    }

    await delay()
    const username = payload.username.trim()
    const email = payload.email.trim()
    if (!username || !email || !payload.password) {
      throw new RbacError(400, '用户名、邮箱与密码均为必填项')
    }
    if (store.users.some((u) => u.username === username)) {
      throw new RbacError(409, '用户名已存在')
    }
    if (store.users.some((u) => u.email === email)) {
      throw new RbacError(409, '邮箱已存在')
    }

    const roles = roleIds.map((id) => findRole(id))
    const newUser: RbacUser = {
      id: Math.max(0, ...store.users.map((u) => u.id)) + 1,
      username,
      email,
      is_active: true,
      is_superuser: false,
      roles,
    }
    store.users.push(newUser)
    return clone(newUser)
  },

  async deleteUser(id: number): Promise<void> {
    const actor = requirePermission('user:delete')
    await delay()
    if (actor.id === id) {
      throw new RbacError(RBAC_ERROR.SELF_DELETE, '不能删除当前登录账号')
    }
    findUser(id)
    store.users = store.users.filter((u) => u.id !== id)
  },

  async assignUserRoles(userId: number, roleIds: number[]): Promise<RbacUser> {
    const actor = requirePermission('user:assign')
    await delay()
    const user = findUser(userId)
    const roles = roleIds.map((id) => findRole(id))
    ensureAssignAdminRoleAllowed(actor, roleIds)
    user.roles = roles
    return clone(user)
  },

  async getCurrentUser(): Promise<RbacCurrentUser> {
    const actor = requireActor()
    await delay()
    return {
      ...clone(actor),
      permissions: userPermissions(actor),
    }
  },

  // ---------- 角色 ----------
  async listRoles(query?: PageQuery): Promise<RbacPageResult<RbacRole>> {
    requirePermission('role:list')
    await delay()
    const keyword = query?.keyword?.trim().toLowerCase()
    let roles = [...store.roles]
    if (keyword) {
      roles = roles.filter(
        (r) =>
          r.code.toLowerCase().includes(keyword) ||
          r.name.toLowerCase().includes(keyword) ||
          (r.description || '').toLowerCase().includes(keyword),
      )
    }
    return paginate(roles, query)
  },

  async getAllRoles(): Promise<RbacRole[]> {
    requirePermission('role:list')
    await delay()
    return clone(store.roles)
  },

  async getRole(id: number): Promise<RbacRole> {
    requirePermission('role:read')
    await delay()
    return clone(findRole(id))
  },

  async createRole(payload: CreateRolePayload): Promise<RbacRole> {
    requirePermission('role:create')
    await delay()
    const code = payload.code.trim()
    const name = payload.name.trim()
    if (!code || !name) throw new RbacError(400, '角色编码与名称不能为空')
    if (store.roles.some((r) => r.code === code)) {
      throw new RbacError(409, '角色编码已存在')
    }
    const role: RbacRole = {
      id: Math.max(0, ...store.roles.map((r) => r.id)) + 1,
      code,
      name,
      description: payload.description?.trim() || null,
      permissions: [],
    }
    store.roles.push(role)
    return clone(role)
  },

  async updateRole(id: number, payload: UpdateRolePayload): Promise<RbacRole> {
    requirePermission('role:update')
    await delay()
    const role = findRole(id)
    if (payload.name !== undefined) role.name = payload.name.trim()
    if (payload.description !== undefined) role.description = payload.description.trim() || null
    return clone(role)
  },

  async deleteRole(id: number): Promise<void> {
    requirePermission('role:delete')
    await delay()
    const role = findRole(id)
    if (isBuiltinRole(role.code)) {
      throw new RbacError(
        RBAC_ERROR.BUILTIN_PROTECTED,
        `内置角色「${role.name}」不可删除`,
      )
    }
    store.roles = store.roles.filter((r) => r.id !== id)
    // SQLite 未启用外键，需显式清理 user_roles（PRD 6.4.7）
    for (const user of store.users) {
      user.roles = user.roles.filter((r) => r.id !== id)
    }
  },

  async assignRolePermissions(roleId: number, permissionIds: number[]): Promise<RbacRole> {
    requirePermission('role:assign')
    await delay()
    const role = findRole(roleId)
    const permissions = permissionIds.map((id) => findPermission(id))
    const unique = [...new Map(permissions.map((p) => [p.code, p])).values()]

    if (role.code === 'admin') {
      // PRD 6.4.4：admin 固定拥有 65 条内置权限，不允许掺入自定义权限
      const submitted = new Set(unique.map((p) => p.code))
      const isFull =
        submitted.size === BUILTIN_PERMISSION_CODES.size &&
        [...BUILTIN_PERMISSION_CODES].every((code) => submitted.has(code))
      if (!isFull) {
        throw new RbacError(
          RBAC_ERROR.BUILTIN_PROTECTED,
          '内置 admin 角色的权限集合固定为全部 65 条，不可修改',
        )
      }
    }
    role.permissions = unique
    return clone(role)
  },

  // ---------- 权限 ----------
  async listPermissions(query?: PageQuery): Promise<RbacPageResult<RbacPermission>> {
    requirePermission('permission:list')
    await delay()
    const keyword = query?.keyword?.trim().toLowerCase()
    let permissions = [...store.permissions]
    if (keyword) {
      permissions = permissions.filter(
        (p) =>
          p.code.toLowerCase().includes(keyword) ||
          p.name.toLowerCase().includes(keyword) ||
          (p.description || '').toLowerCase().includes(keyword),
      )
    }
    return paginate(permissions, query)
  },

  async getAllPermissions(): Promise<RbacPermission[]> {
    requirePermission('permission:list')
    await delay()
    return clone(store.permissions)
  },

  async createPermission(payload: CreatePermissionPayload): Promise<RbacPermission> {
    requirePermission('permission:create')
    await delay()
    const code = payload.code.trim()
    const validation = validatePermissionCode(code)
    if (!validation.ok) {
      throw new RbacError(RBAC_ERROR.INVALID_PERMISSION, validation.error || '权限码非法')
    }
    if (store.permissions.some((p) => p.code === code)) {
      throw new RbacError(RBAC_ERROR.INVALID_PERMISSION, `权限码「${code}」已存在`)
    }
    if (!payload.name.trim()) throw new RbacError(400, '权限名称不能为空')

    const permission: RbacPermission = {
      id: Math.max(0, ...store.permissions.map((p) => p.id)) + 1,
      code,
      name: payload.name.trim(),
      description: payload.description?.trim() || null,
    }
    store.permissions.push(permission)
    return clone(permission)
  },

  async updatePermission(id: number, payload: UpdatePermissionPayload): Promise<RbacPermission> {
    requirePermission('permission:update')
    await delay()
    const permission = findPermission(id)
    if (payload.name !== undefined) permission.name = payload.name.trim()
    if (payload.description !== undefined) {
      permission.description = payload.description.trim() || null
    }
    return clone(permission)
  },

  async deletePermission(id: number): Promise<void> {
    requirePermission('permission:delete')
    await delay()
    const permission = findPermission(id)
    if (BUILTIN_PERMISSION_CODES.has(permission.code)) {
      throw new RbacError(
        RBAC_ERROR.BUILTIN_PROTECTED,
        `内置权限「${permission.code}」不可删除`,
      )
    }
    const referenced = store.roles.some((r) =>
      r.permissions.some((p) => p.id === id),
    )
    if (referenced) {
      throw new RbacError(
        RBAC_ERROR.BUILTIN_PROTECTED,
        `权限「${permission.code}」仍被角色引用，无法删除`,
      )
    }
    store.permissions = store.permissions.filter((p) => p.id !== id)
  },
}
