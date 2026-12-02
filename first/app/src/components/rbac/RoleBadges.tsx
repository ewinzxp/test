import { ShieldCheck } from 'lucide-react'
import type { RbacRole } from '@/services/types/rbac'
import { isBuiltinRole } from '@/lib/rbac'

export function RoleBadges({ roles }: { roles: RbacRole[] }) {
  if (roles.length === 0) {
    return <span className="text-xs text-slate-400">无角色</span>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map((role) => {
        const builtin = isBuiltinRole(role.code)
        return (
          <span
            key={role.id}
            title={role.description || role.name}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
              builtin
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {builtin && <ShieldCheck className="h-3 w-3" aria-hidden="true" />}
            {role.name}
            <code className="text-[10px] opacity-60">{role.code}</code>
          </span>
        )
      })}
    </div>
  )
}

const MODULE_STYLES: Record<string, string> = {
  user: 'border-sky-200 bg-sky-50 text-sky-700',
  role: 'border-violet-200 bg-violet-50 text-violet-700',
  permission: 'border-rose-200 bg-rose-50 text-rose-700',
  provider: 'border-orange-200 bg-orange-50 text-orange-700',
  model: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  prompt: 'border-amber-200 bg-amber-50 text-amber-700',
  knowledge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  tool: 'border-teal-200 bg-teal-50 text-teal-700',
  agent: 'border-cyan-200 bg-cyan-50 text-cyan-700',
}

export function ModuleBadge({ module, label }: { module: string; label: string }) {
  return (
    <span
      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${
        MODULE_STYLES[module] || 'border-slate-200 bg-slate-50 text-slate-600'
      }`}
    >
      {label}
    </span>
  )
}
