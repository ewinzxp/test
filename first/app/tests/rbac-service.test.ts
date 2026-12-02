import { beforeEach, describe, expect, it } from 'vitest'
import {
  __getMockStore,
  __resetMockRbac,
  __setMockActor,
  __setMockLatency,
  mockRbacService,
} from '@/services/mock/rbac'

let actorSeq = 0

/** 以超管身份创建一个只拥有指定权限的普通用户，供越权场景测试。 */
async function createActorWith(codes: string[]) {
  actorSeq += 1
  const role = await mockRbacService.createRole({
    code: `test_actor_${actorSeq}`,
    name: `测试角色 ${actorSeq}`,
  })
  const all = await mockRbacService.getAllPermissions()
  const ids = all.filter((p) => codes.includes(p.code)).map((p) => p.id)
  await mockRbacService.assignRolePermissions(role.id, ids)
  const user = await mockRbacService.createUser({
    username: `actor${actorSeq}`,
    email: `actor${actorSeq}@chenguang.dev`,
    password: '123456',
    role_ids: [role.id],
  })
  return user
}

beforeEach(() => {
  __resetMockRbac()
  __setMockLatency(0)
  actorSeq = 0
})

describe('RBAC Mock — 种子数据与当前用户', () => {
  it('播种 65 条权限、4 个角色（3 内置 + 1 自定义）、6 个用户', async () => {
    const permissions = await mockRbacService.getAllPermissions()
    const roles = await mockRbacService.getAllRoles()
    const users = await mockRbacService.listUsers({ page_size: 100 })
    expect(permissions).toHaveLength(65)
    expect(roles).toHaveLength(4)
    expect(users.total).toBe(6)

    const admin = roles.find((r) => r.code === 'admin')!
    expect(admin.permissions).toHaveLength(65)
    expect(roles.find((r) => r.code === 'operator')!.permissions).toHaveLength(23)
    expect(roles.find((r) => r.code === 'viewer')!.permissions).toHaveLength(18)
  })

  it('超管 /users/me 返回 ["*"]', async () => {
    const me = await mockRbacService.getCurrentUser()
    expect(me.username).toBe('admin')
    expect(me.is_superuser).toBe(true)
    expect(me.permissions).toEqual(['*'])
  })

  it('operator 用户的权限并集为 23 条', async () => {
    __setMockActor(2) // zhangsan = operator
    const me = await mockRbacService.getCurrentUser()
    expect(me.permissions).toHaveLength(23)
    expect(me.permissions).toContain('agent:list')
    expect(me.permissions).not.toContain('user:create')
  })

  it('无角色用户可登录（仅 /users/me），业务接口 403', async () => {
    __setMockActor(4) // wangwu 无角色
    const me = await mockRbacService.getCurrentUser()
    expect(me.permissions).toEqual([])
    await expect(mockRbacService.listUsers()).rejects.toMatchObject({
      code: 403,
      message: expect.stringContaining('user:list'),
    })
  })

  it('AC-4：无角色用户创建用户 → 403，且不产生数据变更', async () => {
    __setMockActor(4)
    await expect(
      mockRbacService.createUser({
        username: 'forbidden',
        email: 'forbidden@chenguang.dev',
        password: '123456',
      }),
    ).rejects.toMatchObject({ code: 403 })
    expect(__getMockStore().users.some((u) => u.username === 'forbidden')).toBe(false)
  })

  it('未登录访问业务接口返回 401', async () => {
    __setMockActor(null)
    await expect(mockRbacService.listUsers()).rejects.toMatchObject({ code: 401 })
    await expect(mockRbacService.getCurrentUser()).rejects.toMatchObject({ code: 401 })
  })
})

describe('RBAC Mock — 用户与角色分配', () => {
  it('用户列表支持分页与关键字搜索', async () => {
    const page = await mockRbacService.listUsers({ page: 1, page_size: 2 })
    expect(page.items).toHaveLength(2)
    expect(page.total).toBe(6)
    expect(page.page).toBe(1)
    expect(page.page_size).toBe(2)

    const searched = await mockRbacService.listUsers({ keyword: 'wangwu' })
    expect(searched.total).toBe(1)
    expect(searched.items[0].username).toBe('wangwu')
  })

  it('不指定角色创建用户 → 默认无角色（最小权限）', async () => {
    const user = await mockRbacService.createUser({
      username: 'newuser',
      email: 'newuser@chenguang.dev',
      password: '123456',
    })
    expect(user.roles).toEqual([])
    expect(user.is_superuser).toBe(false)
  })

  it('带 role_ids 创建用户 → 角色立即生效', async () => {
    const user = await mockRbacService.createUser({
      username: 'newviewer',
      email: 'newviewer@chenguang.dev',
      password: '123456',
      role_ids: [3],
    })
    expect(user.roles.map((r) => r.code)).toEqual(['viewer'])
  })

  it('重复用户名/邮箱返回 409', async () => {
    await expect(
      mockRbacService.createUser({
        username: 'admin',
        email: 'another@chenguang.dev',
        password: '123456',
      }),
    ).rejects.toMatchObject({ code: 409 })
  })

  it('AC-15：有 user:create 无 user:assign 时携带 role_ids 创建用户 → 4035', async () => {
    const actor = await createActorWith(['user:list', 'user:read', 'user:create'])
    __setMockActor(actor.id)
    await expect(
      mockRbacService.createUser({
        username: 'delegated',
        email: 'delegated@chenguang.dev',
        password: '123456',
        role_ids: [3],
      }),
    ).rejects.toMatchObject({ code: 4035 })
    expect(__getMockStore().users.some((u) => u.username === 'delegated')).toBe(false)
  })

  it('AC-16：非超管即使有 user:assign 也不能分配内置 admin 角色 → 4035', async () => {
    const actor = await createActorWith(['user:list', 'user:read', 'user:assign'])
    __setMockActor(actor.id)
    await expect(
      mockRbacService.assignUserRoles(2, [1]),
    ).rejects.toMatchObject({ code: 4035 })
  })

  it('分配 / 收回角色即时生效（无需重新登录）', async () => {
    __setMockActor(4) // wangwu 无角色
    await expect(mockRbacService.listUsers()).rejects.toMatchObject({ code: 403 })

    __setMockActor(1)
    await mockRbacService.assignUserRoles(4, [3]) // 授予 viewer

    __setMockActor(4)
    await expect(mockRbacService.listUsers()).resolves.toBeTruthy()

    __setMockActor(1)
    await mockRbacService.assignUserRoles(4, [])
    __setMockActor(4)
    await expect(mockRbacService.listUsers()).rejects.toMatchObject({ code: 403 })
  })

  it('AC-11：不能删除当前登录用户 → 4032', async () => {
    await expect(mockRbacService.deleteUser(1)).rejects.toMatchObject({ code: 4032 })
    expect(__getMockStore().users.some((u) => u.id === 1)).toBe(true)
  })

  it('AC-6 / G5：权限变更后下一个请求立即按新权限判定', async () => {
    __setMockActor(3) // lisi = viewer
    await expect(mockRbacService.listUsers()).resolves.toBeTruthy()

    __setMockActor(1)
    await mockRbacService.assignRolePermissions(3, []) // 清空 viewer 权限

    __setMockActor(3)
    await expect(mockRbacService.listUsers()).rejects.toMatchObject({ code: 403 })
  })
})

describe('RBAC Mock — 内置角色保护', () => {
  it('AC-9：删除内置角色 → 4031，角色保留', async () => {
    for (const id of [1, 2, 3]) {
      await expect(mockRbacService.deleteRole(id)).rejects.toMatchObject({ code: 4031 })
    }
    expect(__getMockStore().roles.filter((r) => ['admin', 'operator', 'viewer'].includes(r.code))).toHaveLength(3)
  })

  it('删除自定义角色会同步清理用户的角色关联', async () => {
    const role = await mockRbacService.createRole({ code: 'temp_role', name: '临时角色' })
    await mockRbacService.assignUserRoles(4, [role.id])
    await mockRbacService.deleteRole(role.id)
    const user = await mockRbacService.getUser(4)
    expect(user.roles).toEqual([])
    expect(__getMockStore().roles.some((r) => r.code === 'temp_role')).toBe(false)
  })

  it('内置角色可改名称/描述，但编码保持不变', async () => {
    const updated = await mockRbacService.updateRole(2, { name: '运营专员', description: '新描述' })
    expect(updated.name).toBe('运营专员')
    expect(updated.code).toBe('operator')
  })

  it('重复角色编码返回 409', async () => {
    await expect(
      mockRbacService.createRole({ code: 'operator', name: '重复' }),
    ).rejects.toMatchObject({ code: 409 })
  })

  it('AC-12：admin 权限集合只能提交全量 65 条，否则 4031', async () => {
    await expect(
      mockRbacService.assignRolePermissions(1, [1, 2, 3]),
    ).rejects.toMatchObject({ code: 4031 })

    const all = await mockRbacService.getAllPermissions()
    const result = await mockRbacService.assignRolePermissions(
      1,
      all.map((p) => p.id),
    )
    expect(result.permissions).toHaveLength(65)

    // 自定义权限不得混入 admin 的固定集合
    const custom = await mockRbacService.createPermission({ code: 'user:export', name: '用户导出' })
    await expect(
      mockRbacService.assignRolePermissions(1, [...all.map((p) => p.id), custom.id]),
    ).rejects.toMatchObject({ code: 4031 })
  })
})

describe('RBAC Mock — 权限管理', () => {
  it('AC-13：非法权限码 → 4034', async () => {
    for (const code of ['User:Read', 'user-list', 'foo:list', 'user:']) {
      await expect(
        mockRbacService.createPermission({ code, name: '非法' }),
      ).rejects.toMatchObject({ code: 4034 })
    }
  })

  it('自定义动作 user:export 允许创建', async () => {
    const permission = await mockRbacService.createPermission({
      code: 'user:export',
      name: '用户导出',
      description: '导出用户列表',
    })
    expect(permission.code).toBe('user:export')
    const all = await mockRbacService.getAllPermissions()
    expect(all).toHaveLength(66)
  })

  it('权限码重复 → 4034', async () => {
    await expect(
      mockRbacService.createPermission({ code: 'user:list', name: '重复' }),
    ).rejects.toMatchObject({ code: 4034 })
  })

  it('AC-10：删除内置权限 → 4031', async () => {
    for (const id of [1, 20, 65]) {
      await expect(mockRbacService.deletePermission(id)).rejects.toMatchObject({ code: 4031 })
    }
    expect(__getMockStore().permissions).toHaveLength(65)
  })

  it('自定义权限被角色引用时不可删除，解除引用后可删除', async () => {
    const permission = await mockRbacService.createPermission({ code: 'user:export', name: '用户导出' })
    const role = await mockRbacService.createRole({ code: 'exporter', name: '导出员' })
    await mockRbacService.assignRolePermissions(role.id, [permission.id])

    await expect(
      mockRbacService.deletePermission(permission.id),
    ).rejects.toMatchObject({ code: 4031 })

    await mockRbacService.assignRolePermissions(role.id, [])
    await mockRbacService.deletePermission(permission.id)
    expect(__getMockStore().permissions.some((p) => p.code === 'user:export')).toBe(false)
  })

  it('权限列表支持关键字搜索', async () => {
    const result = await mockRbacService.listPermissions({ keyword: 'knowledge', page_size: 100 })
    expect(result.total).toBe(9) // 8 动作 + 1 通配
    expect(result.items.every((p) => p.code.startsWith('knowledge:'))).toBe(true)
  })
})
