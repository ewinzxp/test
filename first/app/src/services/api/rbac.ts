import { apiClient } from './client'
import type {
  CreatePermissionPayload,
  CreateRolePayload,
  CreateUserPayload,
  PageQuery,
  RbacCurrentUser,
  RbacPageResult,
  RbacPermission,
  RbacRole,
  RbacUser,
  UpdatePermissionPayload,
  UpdateRolePayload,
} from '../types/rbac'

/**
 * RBAC 真实后端适配层。
 * 路径与 PRD V3 7.2 一致，响应由 apiClient 统一解包 data。
 */
export const apiRbacService = {
  // ---------- 用户 ----------
  async listUsers(query?: PageQuery): Promise<RbacPageResult<RbacUser>> {
    return apiClient.get('/users/search', { params: query as Record<string, unknown> })
  },

  async getUser(id: number): Promise<RbacUser> {
    const user = await apiClient.get<RbacUser>(`/users/${id}`)
    return { ...user, roles: user.roles ?? [] }
  },

  async createUser(payload: CreateUserPayload): Promise<RbacUser> {
    return apiClient.post('/users', payload)
  },

  async deleteUser(id: number): Promise<void> {
    return apiClient.delete(`/users/${id}`)
  },

  async assignUserRoles(userId: number, roleIds: number[]): Promise<RbacUser> {
    return apiClient.put(`/users/${userId}/roles`, { role_ids: roleIds })
  },

  async getCurrentUser(): Promise<RbacCurrentUser> {
    const user = await apiClient.get<RbacCurrentUser>('/users/me')
    return {
      ...user,
      roles: user.roles ?? [],
      // 后端未升级前可能不返回 permissions，降级为空集合而非 ["*"]
      permissions: user.permissions ?? [],
    }
  },

  // ---------- 角色 ----------
  async listRoles(query?: PageQuery): Promise<RbacPageResult<RbacRole>> {
    return apiClient.get('/roles/search', { params: query as Record<string, unknown> })
  },

  async getAllRoles(): Promise<RbacRole[]> {
    return apiClient.get('/roles/')
  },

  async getRole(id: number): Promise<RbacRole> {
    return apiClient.get(`/roles/${id}`)
  },

  async createRole(payload: CreateRolePayload): Promise<RbacRole> {
    return apiClient.post('/roles', payload)
  },

  async updateRole(id: number, payload: UpdateRolePayload): Promise<RbacRole> {
    return apiClient.put(`/roles/${id}`, payload)
  },

  async deleteRole(id: number): Promise<void> {
    return apiClient.delete(`/roles/${id}`)
  },

  async assignRolePermissions(roleId: number, permissionIds: number[]): Promise<RbacRole> {
    return apiClient.put(`/roles/${roleId}/permissions`, { permission_ids: permissionIds })
  },

  // ---------- 权限 ----------
  async listPermissions(query?: PageQuery): Promise<RbacPageResult<RbacPermission>> {
    return apiClient.get('/permissions/search', { params: query as Record<string, unknown> })
  },

  async getAllPermissions(): Promise<RbacPermission[]> {
    return apiClient.get('/permissions/')
  },

  async createPermission(payload: CreatePermissionPayload): Promise<RbacPermission> {
    return apiClient.post('/permissions', payload)
  },

  async updatePermission(id: number, payload: UpdatePermissionPayload): Promise<RbacPermission> {
    return apiClient.put(`/permissions/${id}`, payload)
  },

  async deletePermission(id: number): Promise<void> {
    return apiClient.delete(`/permissions/${id}`)
  },
}
