import { describe, expect, it } from 'vitest'
import {
  hasPermission,
  isBuiltinRole,
  PERMISSION_MODULES,
  validatePermissionCode,
} from '@/lib/rbac'
import {
  BUILTIN_PERMISSIONS,
  BUILTIN_PERMISSION_CODES,
  BUILTIN_ROLE_DEFS,
  OPERATOR_PERMISSION_CODES,
  VIEWER_PERMISSION_CODES,
} from '@/services/mock/data/rbac'

describe('权限码校验（PRD 6.4.3）', () => {
  it.each([
    'user:list',
    'knowledge:retrieval',
    'agent:*',
    'provider:test',
    'user:export',
  ])('合法权限码 %s', (code) => {
    expect(validatePermissionCode(code).ok).toBe(true)
  })

  it.each([
    ['User:Read', '大写模块'],
    ['user-list', '缺少冒号'],
    ['', '空字符串'],
    ['user:', '缺少动作'],
    [':list', '缺少模块'],
    ['foo:list', '模块不在白名单'],
    ['*', '全局通配不允许'],
    ['*:*', '不允许全局通配'],
    ['user:List', '动作大写'],
    ['user:read:extra', '多余冒号'],
  ])('非法权限码 %s（%s）', (code) => {
    expect(validatePermissionCode(code).ok).toBe(false)
  })

  it('模块白名单恰为 9 个', () => {
    expect([...PERMISSION_MODULES].sort()).toEqual(
      ['user', 'role', 'permission', 'provider', 'model', 'prompt', 'knowledge', 'tool', 'agent'].sort(),
    )
    expect(PERMISSION_MODULES).toHaveLength(9)
  })
})

describe('权限匹配算法（PRD 6.4.3 匹配顺序）', () => {
  it('精确命中', () => {
    expect(hasPermission(new Set(['user:list']), 'user:list')).toBe(true)
  })

  it('同模块通配命中', () => {
    expect(hasPermission(new Set(['agent:*']), 'agent:read')).toBe(true)
    expect(hasPermission(new Set(['agent:*']), 'agent:publish')).toBe(true)
  })

  it('通配符不得跨模块', () => {
    expect(hasPermission(new Set(['user:*']), 'agent:read')).toBe(false)
  })

  it('模块相同但动作不同不命中', () => {
    expect(hasPermission(new Set(['user:list']), 'user:delete')).toBe(false)
  })

  it('空集合与全局 * 不命中', () => {
    expect(hasPermission(new Set(), 'user:list')).toBe(false)
    expect(hasPermission(new Set(['*']), 'user:list')).toBe(false)
  })
})

describe('内置权限与角色数据（PRD 6.4.3 / 6.4.4）', () => {
  it('内置权限共 65 条且互不重复', () => {
    expect(BUILTIN_PERMISSIONS).toHaveLength(65)
    expect(new Set(BUILTIN_PERMISSIONS.map((p) => p.code)).size).toBe(65)
    expect(BUILTIN_PERMISSION_CODES.size).toBe(65)
  })

  it('每条内置权限都通过格式校验', () => {
    for (const permission of BUILTIN_PERMISSIONS) {
      expect(validatePermissionCode(permission.code).ok, permission.code).toBe(true)
    }
  })

  it('每个模块恰好 1 条通配码', () => {
    const wildcards = BUILTIN_PERMISSIONS.filter((p) => p.code.endsWith(':*'))
    expect(wildcards).toHaveLength(9)
    expect(new Set(wildcards.map((p) => p.code.split(':')[0]))).toEqual(
      new Set(PERMISSION_MODULES),
    )
  })

  it('operator 23 条、viewer 18 条，且均为内置子集', () => {
    expect(OPERATOR_PERMISSION_CODES).toHaveLength(23)
    expect(VIEWER_PERMISSION_CODES).toHaveLength(18)
    for (const code of [...OPERATOR_PERMISSION_CODES, ...VIEWER_PERMISSION_CODES]) {
      expect(BUILTIN_PERMISSION_CODES.has(code), code).toBe(true)
    }
  })

  it('viewer 为 9 个模块各 list + read', () => {
    for (const module of PERMISSION_MODULES) {
      expect(VIEWER_PERMISSION_CODES).toContain(`${module}:list`)
      expect(VIEWER_PERMISSION_CODES).toContain(`${module}:read`)
    }
  })

  it('内置角色为 admin / operator / viewer', () => {
    expect(Object.keys(BUILTIN_ROLE_DEFS).sort()).toEqual(['admin', 'operator', 'viewer'])
    expect(isBuiltinRole('admin')).toBe(true)
    expect(isBuiltinRole('knowledge_editor')).toBe(false)
  })
})
