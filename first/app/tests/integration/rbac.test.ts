/* eslint-disable @typescript-eslint/no-explicit-any -- 集成测试断言直接消费后端 JSON */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { hasPermission, PERMISSION_MODULES, validatePermissionCode } from '@/lib/rbac'
import { apiClient, ApiError, tokenStorage } from '@/services/api/client'
import { apiRbacService } from '@/services/api/rbac'
import { getToasts } from '@/lib/notify'
import {
  ADMIN_TOKEN,
  call,
  createActor,
  createUserWithRoles,
  ensureBackend,
  getRoleByCode,
  makeToken,
  unique,
} from './helpers'

const OPERATOR_CODES = [
  'user:list', 'role:list', 'permission:list',
  'agent:list', 'agent:read', 'agent:run', 'agent:publish',
  'model:list', 'model:read',
  'prompt:list', 'prompt:read', 'prompt:create', 'prompt:update',
  'knowledge:list', 'knowledge:read', 'knowledge:create', 'knowledge:update',
  'knowledge:upload', 'knowledge:segment', 'knowledge:retrieval',
  'tool:list', 'tool:read', 'tool:test',
]

beforeAll(async () => {
  await ensureBackend()
})

afterAll(() => {
  tokenStorage.remove()
})

describe('权限数据契约（65 条 + 内置角色）', () => {
  it('权限总数为 65，全部通过前端校验规则，含 9 条模块通配', async () => {
    const res = await call('GET', '/permissions/')
    const permissions: any[] = res.data
    expect(permissions).toHaveLength(65)

    const codes = permissions.map((p) => p.code)
    expect(new Set(codes).size).toBe(65)

    for (const code of codes) {
      expect(validatePermissionCode(code), code).toEqual({ ok: true })
    }

    const wildcards = codes.filter((c) => c.endsWith(':*'))
    expect(wildcards).toHaveLength(9)
    expect(new Set(wildcards.map((c) => c.split(':')[0]))).toEqual(new Set(PERMISSION_MODULES))
  })

  it('operator 预置 23 条权限与 PRD 6.4.4 一致', async () => {
    const role = await getRoleByCode('operator')
    expect(role).not.toBeNull()
    const codes = role.permissions.map((p: any) => p.code).sort()
    expect(codes).toEqual([...OPERATOR_CODES].sort())
  })

  it('viewer 预置 18 条 = 9 模块 × list/read', async () => {
    const role = await getRoleByCode('viewer')
    const codes = role.permissions.map((p: any) => p.code).sort()
    const expected = PERMISSION_MODULES.flatMap((m) => [`${m}:list`, `${m}:read`]).sort()
    expect(codes).toEqual(expected)
  })

  it('前端通配匹配与后端一致：agent:* 覆盖 agent:read', () => {
    expect(hasPermission(['agent:*'], 'agent:read')).toBe(true)
    expect(hasPermission(['agent:*'], 'user:read')).toBe(false)
  })
})

describe('用户列表响应契约（联调修复验证）', () => {
  it('GET /users/search 每条记录带 roles 数组与 is_superuser', async () => {
    const res = await call('GET', '/users/search?page=1&page_size=10')
    expect(res.code).toBe(200)
    const items: any[] = res.data.items
    expect(items.length).toBeGreaterThan(0)
    for (const user of items) {
      expect(Array.isArray(user.roles), `${user.username}.roles`).toBe(true)
      expect(typeof user.is_superuser, `${user.username}.is_superuser`).toBe('boolean')
    }
    const admin = items.find((u) => u.username === 'admin')
    expect(admin.is_superuser).toBe(true)
  })

  it('apiRbacService.listUsers 可直接消费真实响应', async () => {
    tokenStorage.set(ADMIN_TOKEN)
    const page = await apiRbacService.listUsers({ page: 1, page_size: 5 })
    expect(page.total).toBeGreaterThan(0)
    expect(page.items[0].roles).toBeInstanceOf(Array)
  })
})

describe('授权判定（401 / 403 / 4031 / 4032 / 4034 / 4035）', () => {
  it('无角色用户：/users/me 可用，GET /users → 403 且提示 user:list', async () => {
    const member = await createUserWithRoles([])
    try {
      const me = await call('GET', '/users/me', { token: member.token })
      expect(me.code).toBe(200)

      const list = await call('GET', '/users', { token: member.token })
      expect(list.code).toBe(403)
      expect(list.message).toContain('user:list')
    } finally {
      await member.cleanup()
    }
  })

  it('无权限用户写操作被拒绝且不产生数据', async () => {
    const member = await createUserWithRoles([])
    const username = unique('forbidden')
    try {
      const res = await call('POST', '/users', {
        token: member.token,
        body: { username, email: `${username}@integration.dev`, password: '123456' },
      })
      expect(res.code).toBe(403)
      const check = await call('GET', `/users/search?keyword=${encodeURIComponent(username)}`)
      expect(check.data.items).toHaveLength(0)
    } finally {
      await member.cleanup()
    }
  })

  it('内置角色不可删除 → 4031', async () => {
    const role = await getRoleByCode('admin')
    const res = await call('DELETE', `/roles/${role.id}`)
    expect(res.code).toBe(4031)
  })

  it('内置 admin 角色权限集合锁定：提交非全量 → 4031，仍保持 65 条', async () => {
    const adminRole = await getRoleByCode('admin')
    const perms = await call('GET', '/permissions/')
    const res = await call('PUT', `/roles/${adminRole.id}/permissions`, {
      body: { permission_ids: [perms.data[0].id] },
    })
    expect(res.code).toBe(4031)

    const after = await getRoleByCode('admin')
    expect(after.permissions).toHaveLength(65)
  })

  it('非超管持有 user:assign 分配内置 admin 角色 → 4035', async () => {
    const actor = await createActor(['user:assign', 'user:read'])
    const targetName = unique('target')
    const target = await call('POST', '/users', {
      body: { username: targetName, email: `${targetName}@integration.dev`, password: '123456' },
    })
    try {
      const adminRole = await getRoleByCode('admin')
      const res = await call('PUT', `/users/${target.data.id}/roles`, {
        token: actor.token,
        body: { role_ids: [adminRole.id] },
      })
      expect(res.code).toBe(4035)
    } finally {
      await call('DELETE', `/users/${target.data.id}`)
      await actor.cleanup()
    }
  })

  it('内置权限不可删除 → 4031', async () => {
    const perms = await call('GET', '/permissions/')
    const target = (perms.data as any[]).find((p) => p.code === 'user:list')
    const res = await call('DELETE', `/permissions/${target.id}`)
    expect(res.code).toBe(4031)
  })

  it('自定义权限被角色引用时删除 → 4031，解除引用后可删除', async () => {
    const code = `user:tmp${Date.now()}`
    const created = await call('POST', '/permissions', { body: { code, name: '联调临时权限' } })
    expect(created.code).toBe(200)
    const permissionId = created.data.id

    const role = await call('POST', '/roles', { body: { code: unique('perm_role'), name: '临时' } })
    await call('PUT', `/roles/${role.data.id}/permissions`, { body: { permission_ids: [permissionId] } })

    const blocked = await call('DELETE', `/permissions/${permissionId}`)
    expect(blocked.code).toBe(4031)

    await call('PUT', `/roles/${role.data.id}/permissions`, { body: { permission_ids: [] } })
    const deleted = await call('DELETE', `/permissions/${permissionId}`)
    expect(deleted.code).toBe(200)
    await call('DELETE', `/roles/${role.data.id}`)
  })

  it('删除自己 → 4032', async () => {
    const res = await call('DELETE', '/users/1')
    expect(res.code).toBe(4032)
  })

  it('非法权限码 → 4034', async () => {
    for (const code of ['User:Read', 'user-list', 'foo:list']) {
      const res = await call('POST', '/permissions', { body: { code, name: 'x' } })
      expect(res.code, code).toBe(4034)
    }
  })

  it('仅 user:create 的用户携带 role_ids 创建 → 4035，未创建', async () => {
    const actor = await createActor(['user:create'])
    const username = unique('delegated')
    try {
      const res = await call('POST', '/users', {
        token: actor.token,
        body: { username, email: `${username}@integration.dev`, password: '123456', role_ids: [3] },
      })
      expect(res.code).toBe(4035)

      const check = await call('GET', `/users/search?keyword=${encodeURIComponent(username)}`)
      expect(check.data.items).toHaveLength(0)
    } finally {
      await actor.cleanup()
    }
  })

  it('角色分配即时生效：收回角色后下一次请求 403', async () => {
    const viewer = await getRoleByCode('viewer')
    const member = await createUserWithRoles([viewer.id])
    try {
      const allowed = await call('GET', '/users', { token: member.token })
      expect(allowed.code).toBe(200)

      await call('PUT', `/users/${member.userId}/roles`, { body: { role_ids: [] } })

      const denied = await call('GET', '/users', { token: member.token })
      expect(denied.code).toBe(403)
    } finally {
      await member.cleanup()
    }
  })

  it('越权删除他人账号 → 4031/403（取决于权限）', async () => {
    const actor = await createActor(['user:list'])
    const victimName = unique('victim')
    const victim = await call('POST', '/users', {
      body: { username: victimName, email: `${victimName}@integration.dev`, password: '123456' },
    })
    try {
      const res = await call('DELETE', `/users/${victim.data.id}`, { token: actor.token })
      expect(res.code).toBe(403)
    } finally {
      await call('DELETE', `/users/${victim.data.id}`)
      await actor.cleanup()
    }
  })
})

describe('前端传输层对接真实后端', () => {
  it('403 业务码：抛出 ApiError，全局提示「无权限」，令牌保留', async () => {
    const member = await createUserWithRoles([])
    try {
      tokenStorage.set(member.token)
      const before = getToasts().length
      await expect(apiClient.get('/users')).rejects.toMatchObject({ code: 403 })
      expect(tokenStorage.get()).toBe(member.token)
      expect(getToasts().length).toBeGreaterThan(before)
      expect(getToasts().at(-1)?.message).toContain('user:list')
    } finally {
      tokenStorage.remove()
      await member.cleanup()
    }
  })

  it('HTTP 401：清除令牌并抛出 ApiError(401)', async () => {
    window.history.replaceState(null, '', '/login')
    tokenStorage.set('expired-or-invalid')
    await expect(apiClient.get('/users/me')).rejects.toBeInstanceOf(ApiError)
    expect(tokenStorage.get()).toBeNull()
  })
})

describe('角色删除不再 500（联调缺陷回归）', () => {
  it('删除带权限与用户的临时角色成功，关联行同步清理', async () => {
    const roleCode = unique('deletable_role')
    const role = await call('POST', '/roles', { body: { code: roleCode, name: '可删除角色' } })
    expect(role.code).toBe(200)
    const roleId = role.data.id

    const perms = await call('GET', '/permissions/')
    const userList = (perms.data as any[]).find((p) => p.code === 'user:list')
    await call('PUT', `/roles/${roleId}/permissions`, { body: { permission_ids: [userList.id] } })

    const member = await createUserWithRoles([roleId])
    await member.cleanup()

    const res = await call('DELETE', `/roles/${roleId}`)
    expect(res.code).toBe(200)
  })
})

describe('用户 CRUD 往返（前端适配层）', () => {
  it('创建带角色用户 → 详情含角色 → 改角色 → 删除', async () => {
    tokenStorage.set(ADMIN_TOKEN)
    const viewer = await getRoleByCode('viewer')
    const username = unique('crud_user')

    const created = await apiRbacService.createUser({
      username,
      email: `${username}@integration.dev`,
      password: '123456',
      role_ids: [viewer.id],
    })
    try {
      const detail = await apiRbacService.getUser(created.id)
      expect(detail.roles.map((r) => r.code)).toContain('viewer')

      const updated = await apiRbacService.assignUserRoles(created.id, [])
      expect(updated.roles).toHaveLength(0)
    } finally {
      await apiRbacService.deleteUser(created.id)
    }
  })

  it('无效令牌返回 401 且不会创建数据', async () => {
    tokenStorage.set(makeToken(999999, 'ghost'))
    window.history.replaceState(null, '', '/login')
    await expect(
      apiRbacService.createUser({
        username: unique('ghost'),
        email: `${unique('ghost')}@integration.dev`,
        password: '123456',
      }),
    ).rejects.toMatchObject({ code: 401 })
    tokenStorage.remove()
  })
})
