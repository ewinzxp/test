import { USE_MOCK } from './config'
import { mockRbacService } from './mock/rbac'
import { apiRbacService } from './api/rbac'

/**
 * RBAC 数据入口：页面只依赖该单例，不感知 Mock / 真实后端。
 * `VITE_USE_MOCK=false` 时走 FastAPI。
 */
export const rbacService = USE_MOCK ? mockRbacService : apiRbacService

export { USE_MOCK }

export type {
  RbacCurrentUser,
  RbacPermission,
  RbacRole,
  RbacUser,
  RbacPageResult,
  CreateUserPayload,
  CreateRolePayload,
  CreatePermissionPayload,
  PageQuery,
} from './types/rbac'

export { RbacError, RBAC_ERROR } from './types/rbac'
