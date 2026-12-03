import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import SystemUsers from '@/pages/system/Users'
import SystemRoles from '@/pages/system/Roles'
import SystemPermissions from '@/pages/system/Permissions'
import { tokenStorage } from '@/services/api/client'
import { ADMIN_TOKEN, ensureBackend } from './helpers'

beforeAll(async () => {
  await ensureBackend()
})

beforeEach(() => {
  tokenStorage.set(ADMIN_TOKEN)
})

describe('系统管理页面 × 真实后端', () => {
  it('用户管理页渲染真实用户与角色徽标', async () => {
    render(<SystemUsers />)

    const adminRow = await screen.findByTestId('user-row-admin', undefined, { timeout: 10000 })
    expect(within(adminRow).getByText('超管')).toBeInTheDocument()
    // 角色名称来自后端 roles 关联（联调重点：列表接口必须返回 roles）
    expect(within(adminRow).getByText('管理员')).toBeInTheDocument()

    const zhangsanRow = screen.getByTestId('user-row-zhangsan')
    // 角色名称来自后端 roles 关联（联调重点：列表接口必须返回 roles）
    expect(within(zhangsanRow).getByText('运营人员')).toBeInTheDocument()
  })

  it('角色管理页展示 3 个内置角色，admin 删除按钮禁用', async () => {
    render(<SystemRoles />)

    const adminRow = await screen.findByTestId('role-row-admin', undefined, { timeout: 10000 })
    expect(screen.getByTestId('role-row-operator')).toBeInTheDocument()
    expect(screen.getByTestId('role-row-viewer')).toBeInTheDocument()

    const deleteButton = within(adminRow).getByLabelText(/删除角色/)
    expect(deleteButton).toBeDisabled()
  })

  it('权限管理页展示内置权限，内置权限删除按钮禁用', async () => {
    render(<SystemPermissions />)

    const userListRow = await screen.findByTestId('permission-row-user:list', undefined, {
      timeout: 10000,
    })
    const deleteButton = within(userListRow).getByLabelText(/删除权限 user:list/)
    expect(deleteButton).toBeDisabled()
  })
})
