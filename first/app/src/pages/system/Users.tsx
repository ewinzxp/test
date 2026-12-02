import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, Search, ShieldCheck, Trash2, Users as UsersIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import Pagination from '@/components/Pagination'
import RbacModal from '@/components/rbac/RbacModal'
import { RoleBadges } from '@/components/rbac/RoleBadges'
import { rbacService } from '@/services/rbac'
import type { RbacRole, RbacUser } from '@/services/types/rbac'
import { notify } from '@/lib/notify'

const PAGE_SIZE = 5

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败'
}

function RoleCheckboxList({
  roles,
  selected,
  onToggle,
  disabled,
}: {
  roles: RbacRole[]
  selected: number[]
  onToggle: (id: number) => void
  disabled?: boolean
}) {
  return (
    <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-2">
      {roles.map((role) => (
        <label
          key={role.id}
          className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-white"
        >
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-slate-900"
            checked={selected.includes(role.id)}
            onChange={() => onToggle(role.id)}
            disabled={disabled}
            aria-label={`选择角色 ${role.name}`}
          />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-slate-800">{role.name}</span>
            <span className="block truncate text-xs text-slate-500">
              {role.code} · {role.permissions.length} 项权限
            </span>
          </span>
        </label>
      ))}
      {roles.length === 0 && (
        <p className="col-span-full py-2 text-center text-sm text-slate-400">暂无角色可选</p>
      )}
    </div>
  )
}

// ---------- 创建用户 ----------
function CreateUserDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
}) {
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [roles, setRoles] = useState<RbacRole[]>([])
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setForm({ username: '', email: '', password: '' })
    setSelectedRoleIds([])
    setError('')
    rbacService
      .getAllRoles()
      .then(setRoles)
      .catch((err) => notify(errorMessage(err), 'error'))
  }, [open])

  const toggleRole = (id: number) =>
    setSelectedRoleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.username.trim() || !form.email.trim() || !form.password) {
      setError('请填写用户名、邮箱与初始密码')
      return
    }
    setLoading(true)
    setError('')
    try {
      await rbacService.createUser({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(selectedRoleIds.length > 0 ? { role_ids: selectedRoleIds } : {}),
      })
      notify('用户创建成功', 'success')
      onCreated()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <RbacModal
      open={open}
      title="添加用户"
      description="不分配角色时，新用户仅能访问个人信息接口（最小权限）。"
      onClose={onClose}
      widthClassName="max-w-xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button type="submit" form="create-user-form" disabled={loading}>
            {loading ? '创建中...' : '创建用户'}
          </Button>
        </>
      }
    >
      <form id="create-user-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-username">用户名</Label>
            <Input
              id="new-username"
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              placeholder="如 zhangsan"
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-email">邮箱</Label>
            <Input
              id="new-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="zhangsan@chenguang.dev"
              disabled={loading}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">初始密码</Label>
          <Input
            id="new-password"
            type="password"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            placeholder="至少 6 位"
            disabled={loading}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>分配角色（可选）</Label>
            <span className="text-xs text-slate-500">已选 {selectedRoleIds.length} 个</span>
          </div>
          <RoleCheckboxList
            roles={roles}
            selected={selectedRoleIds}
            onToggle={toggleRole}
            disabled={loading}
          />
          <p className="text-xs text-slate-500">
            同时分配角色时需要 <code className="rounded bg-slate-100 px-1">user:assign</code> 权限，
            内置 admin 角色仅超级管理员可分配。
          </p>
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}
      </form>
    </RbacModal>
  )
}

// ---------- 分配角色 ----------
function AssignRolesDialog({
  open,
  user,
  onClose,
  onSaved,
}: {
  open: boolean
  user: RbacUser | null
  onClose: () => void
  onSaved: () => void
}) {
  const [roles, setRoles] = useState<RbacRole[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !user) return
    setError('')
    setSelectedIds(user.roles.map((r) => r.id))
    rbacService
      .getAllRoles()
      .then(setRoles)
      .catch((err) => notify(errorMessage(err), 'error'))
  }, [open, user])

  const toggle = (id: number) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )

  const handleSave = async () => {
    if (!user) return
    setLoading(true)
    setError('')
    try {
      await rbacService.assignUserRoles(user.id, selectedIds)
      notify('角色分配已生效', 'success')
      onSaved()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <RbacModal
      open={open}
      title={`分配角色${user ? ` — ${user.username}` : ''}`}
      description="权限变更在下一个请求即时生效，无需重新登录。"
      onClose={onClose}
      widthClassName="max-w-lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? '保存中...' : '保存'}
          </Button>
        </>
      }
    >
      <RoleCheckboxList roles={roles} selected={selectedIds} onToggle={toggle} disabled={loading} />
      {selectedIds.length === 0 && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
          未选择角色时，该用户将失去全部业务权限。
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </RbacModal>
  )
}

// ---------- 主页面 ----------
export default function SystemUsers() {
  const [users, setUsers] = useState<RbacUser[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [createOpen, setCreateOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignUser, setAssignUser] = useState<RbacUser | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<RbacUser | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await rbacService.listUsers({
        page,
        page_size: PAGE_SIZE,
        keyword: search || undefined,
      })
      setUsers(res.items)
      setTotal(res.total)
    } catch (err) {
      setLoadError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    void load()
  }, [load])

  const handleSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const openAssign = (user: RbacUser) => {
    setAssignUser(user)
    setAssignOpen(true)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await rbacService.deleteUser(deleteTarget.id)
      notify('用户已删除', 'success')
      await load()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setDeleting(false)
      setDeleteOpen(false)
      setDeleteTarget(null)
    }
  }

  const stats = useMemo(() => {
    const active = users.filter((u) => u.is_active).length
    const withoutRole = users.filter((u) => u.roles.length === 0).length
    return { active, withoutRole }
  }, [users])

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">用户管理</h1>
          <p className="mt-1 text-sm text-slate-500">
            管理账号与角色分配；角色决定用户能访问哪些接口。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            添加用户
          </Button>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-slate-500">
              <UsersIcon className="h-4 w-4" /> 总用户数
            </CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-semibold">{total}</div></CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">当前页活跃</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-semibold text-emerald-600">{stats.active}</div></CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">当前页无角色</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-semibold text-amber-600">{stats.withoutRole}</div></CardContent>
        </Card>
      </div>

      <Card className="border-slate-200/70 shadow-sm">
        <CardHeader>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="搜索用户"
              placeholder="搜索用户名或邮箱..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">ID</TableHead>
                <TableHead>用户名</TableHead>
                <TableHead>邮箱</TableHead>
                <TableHead className="min-w-[220px]">角色</TableHead>
                <TableHead className="w-24">状态</TableHead>
                <TableHead className="w-32">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    加载中...
                  </TableCell>
                </TableRow>
              ) : loadError ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center">
                    <p className="text-sm text-red-600">{loadError}</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
                      重试
                    </Button>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    暂无用户，点击右上角「添加用户」创建。
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id} data-testid={`user-row-${user.username}`}>
                    <TableCell className="text-sm text-slate-400">{user.id}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-800">{user.username}</span>
                        {user.is_superuser && (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                            超管
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600">{user.email}</TableCell>
                    <TableCell><RoleBadges roles={user.roles} /></TableCell>
                    <TableCell>
                      <Badge variant={user.is_active ? 'default' : 'secondary'}>
                        {user.is_active ? '活跃' : '停用'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          title="分配角色"
                          aria-label={`为 ${user.username} 分配角色`}
                          onClick={() => openAssign(user)}
                        >
                          <ShieldCheck className="h-4 w-4 text-slate-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          title="删除用户"
                          aria-label={`删除用户 ${user.username}`}
                          onClick={() => {
                            setDeleteTarget(user)
                            setDeleteOpen(true)
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} onChange={setPage} />
        </CardContent>
      </Card>

      <CreateUserDialog open={createOpen} onClose={() => setCreateOpen(false)} onCreated={load} />
      <AssignRolesDialog
        open={assignOpen}
        user={assignUser}
        onClose={() => setAssignOpen(false)}
        onSaved={load}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除用户</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「{deleteTarget?.username}」吗？该操作不可撤销，且不能删除当前登录账号。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault()
                void handleDelete()
              }}
              disabled={deleting}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleting ? '删除中...' : '删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
