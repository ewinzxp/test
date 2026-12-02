import { useCallback, useEffect, useMemo, useState } from 'react'
import { Edit, Lock, Plus, RefreshCw, Search, ShieldAlert, Trash2 } from 'lucide-react'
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
import type { RbacPermission } from '@/services/types/rbac'
import {
  MODULE_LABELS,
  PERMISSION_MODULES,
  permissionModule,
  validatePermissionCode,
  type PermissionModule,
} from '@/lib/rbac'
import { BUILTIN_PERMISSION_CODES } from '@/services/mock/data/rbac'
import { notify } from '@/lib/notify'

const PAGE_SIZE = 10

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败'
}

function isBuiltin(permission: RbacPermission): boolean {
  return BUILTIN_PERMISSION_CODES.has(permission.code)
}

// ---------- 创建 / 编辑权限 ----------
function PermissionFormDialog({
  open,
  permission,
  existingCodes,
  onClose,
  onSaved,
}: {
  open: boolean
  permission: RbacPermission | null
  existingCodes: Set<string>
  onClose: () => void
  onSaved: () => void
}) {
  const [module, setModule] = useState<PermissionModule>('user')
  const [action, setAction] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    if (permission) {
      setModule(permissionModule(permission.code) as PermissionModule)
      setAction(permission.code.split(':')[1] || '')
      setName(permission.name)
      setDescription(permission.description || '')
    } else {
      setModule('user')
      setAction('')
      setName('')
      setDescription('')
    }
    setError('')
  }, [open, permission])

  const code = `${module}:${action.trim()}`
  const validation = validatePermissionCode(code)
  const duplicate = !permission && validation.ok && existingCodes.has(code)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validation.ok) {
      setError(validation.error || '权限码非法')
      return
    }
    if (duplicate) {
      setError(`权限码「${code}」已存在`)
      return
    }
    if (!name.trim()) {
      setError('请填写权限名称')
      return
    }
    setLoading(true)
    setError('')
    try {
      if (permission) {
        await rbacService.updatePermission(permission.id, {
          name: name.trim(),
          description: description.trim(),
        })
        notify('权限已更新', 'success')
      } else {
        await rbacService.createPermission({
          code,
          name: name.trim(),
          description: description.trim() || undefined,
        })
        notify('权限已创建', 'success')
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
      title={permission ? '编辑权限' : '创建权限'}
      description={
        permission
          ? '权限码创建后不可修改，仅可调整名称与描述。'
          : '权限码格式为「模块:动作」，模块限定在 9 个白名单内。'
      }
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button
            type="submit"
            form="permission-form"
            disabled={loading || (permission ? false : !validation.ok)}
          >
            {loading ? '保存中...' : '保存'}
          </Button>
        </>
      }
    >
      <form id="permission-form" onSubmit={handleSubmit} className="space-y-4">
        {permission ? (
          <div className="space-y-1.5">
            <Label>权限编码</Label>
            <Input value={permission.code} disabled readOnly className="font-mono" />
          </div>
        ) : (
          <div className="space-y-2">
            <Label>权限编码</Label>
            <div className="flex items-center gap-2">
              <select
                aria-label="权限模块"
                value={module}
                onChange={(e) => setModule(e.target.value as PermissionModule)}
                disabled={loading}
                className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
              >
                {PERMISSION_MODULES.map((m) => (
                  <option key={m} value={m}>{MODULE_LABELS[m]}（{m}）</option>
                ))}
              </select>
              <span className="text-slate-400">:</span>
              <Input
                aria-label="权限动作"
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="动作，如 list / read / export / *"
                disabled={loading}
                className="font-mono"
              />
            </div>
            <p className="text-xs text-slate-500">
              预览：<code className="rounded bg-slate-100 px-1">{code || '模块:动作'}</code>
              {!validation.ok && action && (
                <span className="ml-2 text-red-500">{validation.error}</span>
              )}
              {duplicate && <span className="ml-2 text-red-500">该权限码已存在</span>}
            </p>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="permission-name">权限名称</Label>
          <Input
            id="permission-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="如 用户导出"
            disabled={loading}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="permission-description">描述</Label>
          <Input
            id="permission-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="可选"
            disabled={loading}
          />
        </div>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
          注意：仅第 7.2 节映射表中的动作会被后端实际校验；自定义动作会被保存，但不影响接口判定。
        </p>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {error}
          </p>
        )}
      </form>
    </RbacModal>
  )
}

// ---------- 主页面 ----------
export default function SystemPermissions() {
  const [permissions, setPermissions] = useState<RbacPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [keyword, setKeyword] = useState('')
  const [moduleFilter, setModuleFilter] = useState<'all' | PermissionModule>('all')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editPermission, setEditPermission] = useState<RbacPermission | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<RbacPermission | null>(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const all = await rbacService.getAllPermissions()
      setPermissions(all)
    } catch (err) {
      setLoadError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    return permissions.filter((p) => {
      const matchesModule = moduleFilter === 'all' || permissionModule(p.code) === moduleFilter
      const matchesKeyword =
        !kw ||
        p.code.toLowerCase().includes(kw) ||
        p.name.toLowerCase().includes(kw) ||
        (p.description || '').toLowerCase().includes(kw)
      return matchesModule && matchesKeyword
    })
  }, [permissions, keyword, moduleFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const existingCodes = useMemo(
    () => new Set(permissions.map((p) => p.code)),
    [permissions],
  )

  const customCount = permissions.filter((p) => !isBuiltin(p)).length
  const builtinCount = permissions.length - customCount

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await rbacService.deletePermission(deleteTarget.id)
      notify('权限已删除', 'success')
      await load()
    } catch (err) {
      notify(errorMessage(err), 'error')
    } finally {
      setDeleting(false)
      setDeleteOpen(false)
      setDeleteTarget(null)
    }
  }

  return (
    <div className="space-y-6 p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">权限管理</h1>
          <p className="mt-1 text-sm text-slate-500">
            内置 65 条权限不可删除；自定义权限被角色引用时同样无法删除。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button
            onClick={() => {
              setEditPermission(null)
              setFormOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            创建权限
          </Button>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">权限总数</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-semibold">{permissions.length}</div></CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-sm font-medium text-slate-500">
              <ShieldAlert className="h-4 w-4" /> 内置权限
            </CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-semibold text-amber-600">{builtinCount}</div></CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">自定义权限</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-semibold text-sky-600">{customCount}</div></CardContent>
        </Card>
        <Card className="border-slate-200/70 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">覆盖模块</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">
              {new Set(permissions.map((p) => permissionModule(p.code))).size}
              <span className="ml-1 text-sm font-normal text-slate-400">/ 9</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200/70 shadow-sm">
        <CardHeader className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="搜索权限"
              placeholder="搜索权限编码、名称..."
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value)
                setPage(1)
              }}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setModuleFilter('all')
                setPage(1)
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                moduleFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              全部
            </button>
            {PERMISSION_MODULES.map((module) => (
              <button
                key={module}
                type="button"
                onClick={() => {
                  setModuleFilter(module)
                  setPage(1)
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  moduleFilter === module
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {MODULE_LABELS[module]}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">模块</TableHead>
                <TableHead>权限编码</TableHead>
                <TableHead>权限名称</TableHead>
                <TableHead>描述</TableHead>
                <TableHead className="w-24">类型</TableHead>
                <TableHead className="w-28">操作</TableHead>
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
              ) : pageItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-400">
                    没有匹配的权限。
                  </TableCell>
                </TableRow>
              ) : (
                pageItems.map((permission) => {
                  const module = permissionModule(permission.code)
                  const builtin = isBuiltin(permission)
                  return (
                    <TableRow key={permission.id} data-testid={`permission-row-${permission.code}`}>
                      <TableCell>
                        <ModuleBadge
                          module={module}
                          label={MODULE_LABELS[module as PermissionModule] || module}
                        />
                      </TableCell>
                      <TableCell>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                          {permission.code}
                        </code>
                      </TableCell>
                      <TableCell className="font-medium text-slate-800">{permission.name}</TableCell>
                      <TableCell className="text-sm text-slate-500">
                        {permission.description || '-'}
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
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            title="编辑"
                            aria-label={`编辑权限 ${permission.code}`}
                            onClick={() => {
                              setEditPermission(permission)
                              setFormOpen(true)
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            title={builtin ? '内置权限不可删除' : '删除权限'}
                            aria-label={`删除权限 ${permission.code}`}
                            disabled={builtin}
                            onClick={() => {
                              setDeleteTarget(permission)
                              setDeleteOpen(true)
                            }}
                          >
                            {builtin ? (
                              <Lock className="h-4 w-4 text-slate-300" />
                            ) : (
                              <Trash2 className="h-4 w-4 text-red-500" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
          <Pagination
            page={safePage}
            total={filtered.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        </CardContent>
      </Card>

      <PermissionFormDialog
        open={formOpen}
        permission={editPermission}
        existingCodes={existingCodes}
        onClose={() => setFormOpen(false)}
        onSaved={load}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除权限</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「{deleteTarget?.name}（{deleteTarget?.code}）」吗？
              被角色引用的权限无法删除。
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
