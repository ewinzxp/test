import {
  MODULE_LABELS,
  ACTION_LABELS,
  type PermissionModule,
} from '@/lib/rbac'
import type { RbacPermission, RbacRole, RbacUser } from '../../types/rbac'

/**
 * PRD V3 6.4.3 权限码总表：56 个动作码 + 9 个模块通配码 = 65 条。
 * 顺序与 PRD 表格一致，便于人工核对。
 */
const MODULE_ACTIONS: Record<PermissionModule, string[]> = {
  user: ['list', 'read', 'create', 'update', 'delete', 'assign'],
  role: ['list', 'read', 'create', 'update', 'delete', 'assign'],
  permission: ['list', 'read', 'create', 'update', 'delete'],
  provider: ['list', 'read', 'create', 'update', 'delete', 'test'],
  model: ['list', 'read', 'create', 'update', 'delete'],
  prompt: ['list', 'read', 'create', 'update', 'delete', 'publish'],
  knowledge: ['list', 'read', 'create', 'update', 'delete', 'upload', 'segment', 'retrieval'],
  tool: ['list', 'read', 'create', 'update', 'delete', 'test', 'enable'],
  agent: ['list', 'read', 'create', 'update', 'delete', 'publish', 'run'],
}

function buildBuiltinPermissions(): RbacPermission[] {
  const result: RbacPermission[] = []
  let id = 1
  for (const module of Object.keys(MODULE_ACTIONS) as PermissionModule[]) {
    const moduleLabel = MODULE_LABELS[module]
    for (const action of MODULE_ACTIONS[module]) {
      const actionLabel = ACTION_LABELS[action] || action
      result.push({
        id: id++,
        code: `${module}:${action}`,
        name: `${moduleLabel}${actionLabel}`,
        description: `允许${actionLabel}${moduleLabel}`,
      })
    }
    result.push({
      id: id++,
      code: `${module}:*`,
      name: `${moduleLabel}全部权限`,
      description: `拥有${moduleLabel}模块的全部操作权限（通配）`,
    })
  }
  return result
}

export const BUILTIN_PERMISSIONS: RbacPermission[] = buildBuiltinPermissions()

export const BUILTIN_PERMISSION_CODES: ReadonlySet<string> = new Set(
  BUILTIN_PERMISSIONS.map((p) => p.code),
)

/** PRD V3 6.4.4：operator 23 条。 */
export const OPERATOR_PERMISSION_CODES: string[] = [
  'user:list',
  'role:list',
  'permission:list',
  'agent:list',
  'agent:read',
  'agent:run',
  'agent:publish',
  'model:list',
  'model:read',
  'prompt:list',
  'prompt:read',
  'prompt:create',
  'prompt:update',
  'knowledge:list',
  'knowledge:read',
  'knowledge:create',
  'knowledge:update',
  'knowledge:upload',
  'knowledge:segment',
  'knowledge:retrieval',
  'tool:list',
  'tool:read',
  'tool:test',
]

/** PRD V3 6.4.4：viewer 为 9 个模块各 list + read，共 18 条。 */
export const VIEWER_PERMISSION_CODES: string[] = (
  ['user', 'role', 'permission', 'provider', 'model', 'prompt', 'knowledge', 'tool', 'agent'] as const
).flatMap((module) => [`${module}:list`, `${module}:read`])

export const BUILTIN_ROLE_DEFS = {
  admin: { name: '系统管理员', description: '拥有全部 65 条权限，权限集合固定不可修改' },
  operator: { name: '运营人员', description: '业务可读写，系统管理只读，共 23 条权限' },
  viewer: { name: '只读用户', description: '9 个模块只读，共 18 条权限' },
} as const

/** 自定义角色示例，用于演示“非内置角色可自由配置权限”。 */
export const CUSTOM_ROLE_DEF = {
  code: 'knowledge_editor',
  name: '知识库编辑',
  description: '只负责知识库内容维护',
  permissionCodes: [
    'knowledge:list',
    'knowledge:read',
    'knowledge:create',
    'knowledge:update',
    'knowledge:upload',
    'knowledge:segment',
    'knowledge:retrieval',
    'agent:list',
    'agent:read',
  ],
}

function permissionsByCodes(
  all: RbacPermission[],
  codes: string[],
): RbacPermission[] {
  const map = new Map(all.map((p) => [p.code, p]))
  return codes.map((code) => map.get(code)).filter((p): p is RbacPermission => Boolean(p))
}

export interface RbacSeedData {
  permissions: RbacPermission[]
  roles: RbacRole[]
  users: RbacUser[]
}

/** 每次调用生成全新的可变数据，避免测试之间互相污染。 */
export function createRbacSeed(): RbacSeedData {
  const permissions = BUILTIN_PERMISSIONS.map((p) => ({ ...p }))
  const allCodes = permissions.map((p) => p.code)

  const roles: RbacRole[] = [
    {
      id: 1,
      code: 'admin',
      name: BUILTIN_ROLE_DEFS.admin.name,
      description: BUILTIN_ROLE_DEFS.admin.description,
      permissions: permissionsByCodes(permissions, allCodes),
    },
    {
      id: 2,
      code: 'operator',
      name: BUILTIN_ROLE_DEFS.operator.name,
      description: BUILTIN_ROLE_DEFS.operator.description,
      permissions: permissionsByCodes(permissions, OPERATOR_PERMISSION_CODES),
    },
    {
      id: 3,
      code: 'viewer',
      name: BUILTIN_ROLE_DEFS.viewer.name,
      description: BUILTIN_ROLE_DEFS.viewer.description,
      permissions: permissionsByCodes(permissions, VIEWER_PERMISSION_CODES),
    },
    {
      id: 4,
      code: CUSTOM_ROLE_DEF.code,
      name: CUSTOM_ROLE_DEF.name,
      description: CUSTOM_ROLE_DEF.description,
      permissions: permissionsByCodes(permissions, CUSTOM_ROLE_DEF.permissionCodes),
    },
  ]

  const role = (code: string): RbacRole[] => {
    const found = roles.find((r) => r.code === code)
    return found ? [found] : []
  }

  const users: RbacUser[] = [
    {
      id: 1,
      username: 'admin',
      email: 'admin@chenguang.dev',
      is_active: true,
      is_superuser: true,
      roles: role('admin'),
    },
    {
      id: 2,
      username: 'zhangsan',
      email: 'zhangsan@chenguang.dev',
      is_active: true,
      is_superuser: false,
      roles: role('operator'),
    },
    {
      id: 3,
      username: 'lisi',
      email: 'lisi@chenguang.dev',
      is_active: true,
      is_superuser: false,
      roles: role('viewer'),
    },
    {
      id: 4,
      username: 'wangwu',
      email: 'wangwu@chenguang.dev',
      is_active: true,
      is_superuser: false,
      // 新用户默认无角色 = 无业务权限（PRD 6.4.5）
      roles: [],
    },
    {
      id: 5,
      username: 'zhaoliu',
      email: 'zhaoliu@chenguang.dev',
      is_active: true,
      is_superuser: false,
      roles: role(CUSTOM_ROLE_DEF.code),
    },
    {
      id: 6,
      username: 'sunqi',
      email: 'sunqi@chenguang.dev',
      is_active: false,
      is_superuser: false,
      roles: role('viewer'),
    },
  ]

  return { permissions, roles, users }
}
