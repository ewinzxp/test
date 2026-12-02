import { useCallback, useEffect, useMemo, useState } from 'react'
import { Edit, KeyRound, Lock, Plus, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react'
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
import { ModuleBadge } from '@/components/rbac/RoleBadges'
import { rbacService } from '@/services/rbac'
import type { RbacPermission, RbacRole } from '@/services/types/rbac'
import {
  MODULE_LABELS,
  PERMISSION_MODULES,
  isBuiltinRole,
  permissionModule,
  type PermissionModule,
} from '@/lib/rbac'
import { notify } from '@/lib/notify'

const PAGE_SIZE = 5

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败'
}

// ---------- 创建 / 编辑角色 ----------
function RoleFormDialog({
  open,
  role,
  onClose,
  onSaved,
}: {
  open: boolean
  role: RbacRole | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState({ code: '', name: '', description: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setForm({
      code: role?.code || '',
      name: role?.name || '',
      description: role?.description || '',
    })
    setError('')
  }, [open, role])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.code.trim() || !form.name.trim()) {
      setError('请填写角色编码与名称')
      return
    }
    setLoading(true)
    setError('')
    try {
      if (role) {
        await rbacService.updateRole(role.id, {
          name: form.name.trim(),
          description: form.description.trim(),
        })
        notify('角色已更新', 'success')
      } else {
        await rbacService.createRole({
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description.trim() || undefined,
        })
        notify('角色已创建，请继续分配权限', 'success')
      }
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
      title={role ? '编辑角色' : '创建角色'}
      description={role ? '角色编码创建后不可修改。' : '新角色默认无权限，创建后可分配权限。'}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button type="submit" form="role-form" disabled={loading}>
            {loading ? '保存中...' : '保存'}
          </Button>
        </>
      }
    >
      <form id="role-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="role-code">角色编码</Label>
          <Input
            id="role-code"
            value={form.code}
            onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
            placeholder="如 knowledge_editor"
            disabled={loading || Boolean(role)}
          />
          <p className="text-xs text-slate-500">
            建议使用小写字母、数字与下划线；内置角色 admin / operator / viewer 的编码不可修改。
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="role-name">角色名称</Label>
          <Input
            id="role-name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="如 知识库编辑"
            disabled={loading}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="role-description">描述</Label>
          <Input
            id="role-description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="可选"
            disabled={loading}
          />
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

// ---------- 分配权限 ----------
function AssignPermissionsDialog({
  open,
  role,
  onClose,
  onSaved,
}: {
  open: boolean
  role: RbacRole | null
  onClose: () => void
  onSaved: () => void
}) {
  const [permissions, setPermissions] = useState<RbacPermission[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [error, setError] = useState('')

  const locked = role?.code === 'admin'

  useEffect(() => {
    if (!open || !role) return
    setKeyword('')
    setError('')
    setSelectedIds(role.permissions.map((p) => p.id))
    setFetching(true)
    rbacService
      .getAllPermissions()
      .then(setPermissions)
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setFetching(false))
  }, [open, role])

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return permissions
    return permissions.filter(
      (p) => p.code.toLowerCase().includes(kw) || p.name.toLowerCase().includes(kw),
    )
  }, [permissions, keyword])

  const groups = useMemo(() => {
    const map = new Map<string, RbacPermission[]>()
    for (const permission of filtered) {
      const module = permissionModule(permission.code)
      const list = map.get(module) || []
      list.push(permission)
      map.set(module, list)
    }
    return PERMISSION_MODULES.filter((module) => map.has(module)).map((module) => ({
      module,
      items: map.get(module) || [],
    }))
  }, [filtered])

  const toggle = (id: number) => {
    if (locked) return
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const toggleModule = (module: PermissionModule) => {
    if (locked) return
    const ids = permissions
      .filter((p) => permissionModule(p.code) === module)
      .map((p) => p.id)
    const allSelected = ids.every((id) => selectedIds.includes(id))
    setSelectedIds((prev) =>
      allSelected
        ? prev.filter((id) => !ids.includes(id))
        : [...new Set([...prev, ...ids])],
    )
  }

  const handleSave = async () => {
    if (!role || locked) return
    setLoading(true)
    setError('')
    try {
      await rbacService.assignRolePermissions(role.id, selectedIds)
      notify('权限分配已生效', 'success')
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
      title={`分配权限${role ? ` — ${role.name}` : ''}`}
      description={
        locked
          ? '内置 admin 角色固定拥有全部 65 条权限，不可增删。'
          : '按模块勾选；权限变更在用户下一个请求即时生效。'
      }
      onClose={onClose}
      widthClassName="max-w-3xl"
      footer={
        <>
          <span className="mr-auto text-sm text-slate-500">
            已选 {selectedIds.length} / {permissions.length || 65} 条
          </span>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button onClick={handleSave} disabled={loading || locked || fetching}>
            {loading ? '保存中...' : '保存权限'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            aria-label="搜索权限"
            placeholder="搜索权限编码或名称..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="pl-9"
          />
        </div>

        {locked && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <Lock className="mt-0.5 h-4 w-4" />
            admin 角色权限集合已锁定（65 条全量），仅可修改名称与描述。
          </div>
        )}

        {fetching ? (
          <p className="py-8 text-center text-sm text-slate-400">权限加载中...</p>
        ) : groups.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">没有匹配的权限</p>
        ) : (
          <div className="space-y-4">
            {groups.map(({ module, items }) => {
              const allSelected = items.every((p) => selectedIds.includes(p.id))
              return (
                <section key={module} className="rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2">
                    <div className="flex items-center gap-2">
                      <ModuleBadge
                        module={module}
                        label={MODULE_LABELS[module as PermissionModule]}
                      />
                      <span className="text-xs text-slate-500">
                        {items.filter((p) => selectedIds.includes(p.id)).length}/{items.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleModule(module as PermissionModule)}
                      disabled={locked}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {allSelected ? '取消全选' : '全选本模块'}
                    </button>
                  </div>
                  <div className="grid gap-1 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {items.map((permission) => (
                      <label
                        key={permission.id}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-slate-900"
                          checked={selectedIds.includes(permission.id)}
                          onChange={() => toggle(permission.id)}
                          disabled={locked}
                          aria-label={`选择权限 ${permission.code}`}
                        />
                        <span className="min-w-0">
                          <code className="block truncate text-xs text-slate-700">
                            {permission.code}
                          </code>
                          <span className="block truncate text-[11px] text-slate-400">
                            {permission.name}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}
      </div>
    </RbacModal>
  )
}

// ---------- 主页面 ----------
export default function SystemRoles() {
  const [roles, setRoles] = useState<RbacRole[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editRole, setEditRole] = useState<RbacRole | null>(null)
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignRole, setAssignRole] = useState<RbacRole | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<RbacRole | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await rbacService.listRoles({
        page,
        page_size: PAGE_SIZE,
        keyword: search || undefined,
      })
      setRoles(res.items)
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

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await rbacService.deleteRole(deleteTarget.id)
      notify('角色已删除', 'success')
      await load()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setDeleting(false)
      setDeleteOpen(false)
      setDeleteTarget(null)
    }
  }

  const builtinCount = roles.filter((r) => isBuiltinRole(r.code)).length

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">角色管理</h1>
          <p className="mt-1 text-sm text-slate-500">
            内置 admin / operator / viewer 不可删除；admin 权限集合固定为 65 条全量。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button
            onClick={() => {
              setEditRole(null)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            创建角色
          </Button>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">角色总数</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-semibold">{total}</div></CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">当前页内置角色</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-2xl font-semibold text-amber-600">
              <ShieldCheck className="h-5 w-5" /> {builtinCount}
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">当前页权限关联</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">
              {roles.reduce((sum, role) => sum + role.permissions.length, 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200/70 shadow-sm">
        <CardHeader>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="搜索角色"
              placeholder="搜索角色名称、编码..."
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
                <TableHead className="w-32">编码</TableHead>
                <TableHead>名称</TableHead>
                <TableHead>描述</TableHead>
                <TableHead className="w-24">类型</TableHead>
                <TableHead className="w-20">权限数</TableHead>
                <TableHead className="w-44">操作</TableHead>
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
              ) : roles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    暂无角色。
                  </TableCell>
                </TableRow>
              ) : (
                roles.map((role) => {
                  const builtin = isBuiltinRole(role.code)
                  const adminLocked = role.code === 'admin'
                  return (
                    <TableRow key={role.id} data-testid={`role-row-${role.code}`}>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs">{role.code}</Badge>
                      </TableCell>
                      <TableCell className="font-medium text-slate-800">{role.name}</TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {role.description || '-'}
                      </TableCell>
                      <TableCell>
                        {builtin ? (
                          <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                            内置
                          </Badge>
                        ) : (
                          <Badge variant="secondary">自定义</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1 text-sm">
                          <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                          {role.permissions.length}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            title="编辑"
                            aria-label={`编辑角色 ${role.name}`}
                            onClick={() => {
                              setEditRole(role)
                              setFormOpen(true)
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title={adminLocked ? 'admin 权限集合固定，不可修改' : '分配权限'}
                            aria-label={`为角色 ${role.name} 分配权限`}
                            disabled={adminLocked}
                            onClick={() => {
                              setAssignRole(role)
                              setAssignOpen(true)
                            }}
                          >
                            {adminLocked ? (
                              <Lock className="h-4 w-4 text-slate-400" />
                            ) : (
                              <KeyRound className="h-4 w-4 text-slate-600" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title={builtin ? '内置角色不可删除' : '删除角色'}
                            aria-label={`删除角色 ${role.name}`}
                            disabled={builtin}
                            onClick={() => {
                              setDeleteTarget(role)
                              setDeleteOpen(true)
                            }}
                          >
                            <Trash2
                              className={`h-4 w-4 ${builtin ? 'text-slate-300' : 'text-red-500'}`}
                            />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} onChange={setPage} />
        </CardContent>
      </Card>

      <RoleFormDialog
        open={formOpen}
        role={editRole}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />
      <AssignPermissionsDialog
        open={assignOpen}
        role={assignRole}
        onClose={() => setAssignOpen(false)}
        onSaved={load}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除角色</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「{deleteTarget?.name}」吗？该角色将从所有用户身上移除，此操作不可撤销。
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
