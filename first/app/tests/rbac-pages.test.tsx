import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SystemUsers from '@/pages/system/Users'
import SystemRoles from '@/pages/system/Roles'
import SystemPermissions from '@/pages/system/Permissions'
import Toaster from '@/components/Toaster'
import { notify } from '@/lib/notify'
import {
  __getMockStore,
  __resetMockRbac,
  __setMockLatency,
} from '@/services/mock/rbac'

function renderPage(page: React.ReactNode) {
  return render(
    <>
      {page}
      <Toaster />
    </>,
  )
}

beforeEach(() => {
  __resetMockRbac()
  __setMockLatency(0)
})

describe('用户管理页 — 角色分配闭环（PRD 7.5）', () => {
  it('渲染用户列表，展示角色与「无角色」状态', async () => {
    renderPage(<SystemUsers />)

    const zhangsan = await screen.findByTestId('user-row-zhangsan')
    expect(within(zhangsan).getByText('运营人员')).toBeInTheDocument()

    const wangwu = screen.getByTestId('user-row-wangwu')
    expect(within(wangwu).getByText('无角色')).toBeInTheDocument()

    const admin = screen.getByTestId('user-row-admin')
    expect(within(admin).getByText('超管')).toBeInTheDocument()
  })

  it('创建用户时可选角色，提交 role_ids 并生效', async () => {
    const user = userEvent.setup()
    renderPage(<SystemUsers />)
    await screen.findByTestId('user-row-admin')

    await user.click(screen.getByRole('button', { name: '添加用户' }))
    const dialog = screen.getByRole('dialog')

    await user.type(within(dialog).getByLabelText('用户名'), 'newbie')
    await user.type(within(dialog).getByLabelText('邮箱'), 'newbie@chenguang.dev')
    await user.type(within(dialog).getByLabelText('初始密码'), '123456')
    await user.click(within(dialog).getByLabelText('选择角色 只读用户'))
    await user.click(within(dialog).getByRole('button', { name: '创建用户' }))

    await waitFor(() => {
      const created = __getMockStore().users.find((u) => u.username === 'newbie')
      expect(created?.roles.map((r) => r.code)).toEqual(['viewer'])
    })
    expect(await screen.findByText('用户创建成功')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('不选角色创建用户 → 默认无角色（最小权限）', async () => {
    const user = userEvent.setup()
    renderPage(<SystemUsers />)
    await screen.findByTestId('user-row-admin')

    await user.click(screen.getByRole('button', { name: '添加用户' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('用户名'), 'plain')
    await user.type(within(dialog).getByLabelText('邮箱'), 'plain@chenguang.dev')
    await user.type(within(dialog).getByLabelText('初始密码'), '123456')
    await user.click(within(dialog).getByRole('button', { name: '创建用户' }))

    await waitFor(() => {
      const created = __getMockStore().users.find((u) => u.username === 'plain')
      expect(created).toBeTruthy()
      expect(created?.roles).toEqual([])
    })
  })

  it('为无角色用户分配 viewer 后列表即时刷新', async () => {
    const user = userEvent.setup()
    renderPage(<SystemUsers />)
    await screen.findByTestId('user-row-wangwu')

    await user.click(screen.getByLabelText('为 wangwu 分配角色'))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByLabelText('选择角色 只读用户'))
    await user.click(within(dialog).getByRole('button', { name: '保存' }))

    await waitFor(() => {
      const updated = __getMockStore().users.find((u) => u.username === 'wangwu')
      expect(updated?.roles.map((r) => r.code)).toEqual(['viewer'])
    })
    expect(await screen.findByText('角色分配已生效')).toBeInTheDocument()
  })

  it('删除自己 → 4032 提示，账号保留', async () => {
    const user = userEvent.setup()
    renderPage(<SystemUsers />)
    await screen.findByTestId('user-row-admin')

    await user.click(screen.getByLabelText('删除用户 admin'))
    const alert = await screen.findByRole('alertdialog')
    await user.click(within(alert).getByRole('button', { name: '删除' }))

    expect(await screen.findByText('不能删除当前登录账号')).toBeInTheDocument()
    expect(__getMockStore().users.some((u) => u.username === 'admin')).toBe(true)
  })
})

describe('角色管理页 — 内置保护与权限分配', () => {
  it('内置角色的删除按钮被禁用，admin 的权限按钮被锁定', async () => {
    renderPage(<SystemRoles />)

    const adminRow = await screen.findByTestId('role-row-admin')
    expect(within(adminRow).getByLabelText('删除角色 系统管理员')).toBeDisabled()
    expect(within(adminRow).getByLabelText('为角色 系统管理员 分配权限')).toBeDisabled()

    const viewerRow = screen.getByTestId('role-row-viewer')
    expect(within(viewerRow).getByLabelText('删除角色 只读用户')).toBeDisabled()
    expect(within(viewerRow).getByLabelText('为角色 只读用户 分配权限')).toBeEnabled()
  })

  it('operator 分配权限对话框展示 23/65，并可增删权限', async () => {
    const user = userEvent.setup()
    renderPage(<SystemRoles />)
    const operatorRow = await screen.findByTestId('role-row-operator')

    await user.click(within(operatorRow).getByLabelText('为角色 运营人员 分配权限'))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('已选 23 / 65 条')).toBeInTheDocument()

    await user.click(within(dialog).getByLabelText('选择权限 agent:delete'))
    expect(within(dialog).getByText('已选 24 / 65 条')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: '保存权限' }))

    await waitFor(() => {
      const role = __getMockStore().roles.find((r) => r.code === 'operator')
      expect(role?.permissions).toHaveLength(24)
      expect(role?.permissions.some((p) => p.code === 'agent:delete')).toBe(true)
    })
    expect(await screen.findByText('权限分配已生效')).toBeInTheDocument()
  })

  it('创建自定义角色后默认无权限', async () => {
    const user = userEvent.setup()
    renderPage(<SystemRoles />)
    await screen.findByTestId('role-row-admin')

    await user.click(screen.getByRole('button', { name: '创建角色' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('角色编码'), 'auditor')
    await user.type(within(dialog).getByLabelText('角色名称'), '审计员')
    await user.click(within(dialog).getByRole('button', { name: '保存' }))

    await waitFor(() => {
      const role = __getMockStore().roles.find((r) => r.code === 'auditor')
      expect(role).toBeTruthy()
      expect(role?.permissions).toEqual([])
    })
  })
})

describe('权限管理页 — 校验、筛选与内置保护', () => {
  it('按模块筛选权限', async () => {
    const user = userEvent.setup()
    renderPage(<SystemPermissions />)
    await screen.findByTestId('permission-row-user:list')

    await user.click(screen.getByRole('button', { name: '知识库' }))
    expect(await screen.findByTestId('permission-row-knowledge:retrieval')).toBeInTheDocument()
    expect(screen.queryByTestId('permission-row-user:list')).not.toBeInTheDocument()
    expect(screen.getAllByTestId(/^permission-row-/)).toHaveLength(9)
  })

  it('非法权限码给出格式提示且提交按钮禁用', async () => {
    const user = userEvent.setup()
    renderPage(<SystemPermissions />)
    await screen.findByTestId('permission-row-user:list')

    await user.click(screen.getByRole('button', { name: '创建权限' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('权限动作'), 'Read')

    expect(within(dialog).getByText(/权限码格式应为/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '保存' })).toBeDisabled()
  })

  it('创建自定义权限 user:export 成功', async () => {
    const user = userEvent.setup()
    renderPage(<SystemPermissions />)
    await screen.findByTestId('permission-row-user:list')

    await user.click(screen.getByRole('button', { name: '创建权限' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('权限动作'), 'export')
    await user.type(within(dialog).getByLabelText('权限名称'), '用户导出')
    await user.click(within(dialog).getByRole('button', { name: '保存' }))

    await waitFor(() => {
      expect(__getMockStore().permissions.some((p) => p.code === 'user:export')).toBe(true)
    })
    expect(await screen.findByText('权限已创建')).toBeInTheDocument()
  })

  it('重复权限码提交后提示已存在', async () => {
    const user = userEvent.setup()
    renderPage(<SystemPermissions />)
    await screen.findByTestId('permission-row-user:list')

    await user.click(screen.getByRole('button', { name: '创建权限' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('权限动作'), 'list')
    await user.type(within(dialog).getByLabelText('权限名称'), '重复权限')
    await user.click(within(dialog).getByRole('button', { name: '保存' }))

    expect(await within(dialog).findByText('权限码「user:list」已存在')).toBeInTheDocument()
    expect(__getMockStore().permissions).toHaveLength(65)
  })

  it('内置权限删除按钮禁用', async () => {
    renderPage(<SystemPermissions />)
    const row = await screen.findByTestId('permission-row-user:list')
    expect(within(row).getByLabelText('删除权限 user:list')).toBeDisabled()
  })
})

describe('全局通知', () => {
  it('403 全局提示可见且可关闭', async () => {
    const user = userEvent.setup()
    render(<Toaster />)
    notify('无权限执行此操作，需要权限：user:list', 'error')

    expect(await screen.findByText(/需要权限：user:list/)).toBeInTheDocument()
    await user.click(screen.getByLabelText('关闭提示'))
    expect(screen.queryByText(/需要权限：user:list/)).not.toBeInTheDocument()
  })
})
