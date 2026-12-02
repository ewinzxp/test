import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { dismissToast, subscribeToasts, type ToastItem, type ToastLevel } from '@/lib/notify'

const LEVEL_STYLES: Record<ToastLevel, string> = {
  info: 'border-slate-200 bg-white text-slate-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  error: 'border-red-200 bg-red-50 text-red-900',
}

const LEVEL_ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
} as const

function ToastCard({ toast }: { toast: ToastItem }) {
  const Icon = LEVEL_ICONS[toast.level as keyof typeof LEVEL_ICONS] || Info
  return (
    <div
      data-testid="toast"
      className={`flex w-80 items-start gap-3 rounded-xl border px-4 py-3 shadow-lg ${LEVEL_STYLES[toast.level]}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="flex-1 text-sm leading-snug">{toast.message}</p>
      <button
        type="button"
        aria-label="关闭提示"
        onClick={() => dismissToast(toast.id)}
        className="rounded p-0.5 opacity-60 transition hover:bg-black/5 hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

/** 全局通知容器，挂载在应用根部。 */
export default function Toaster() {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  useEffect(() => subscribeToasts(setToasts), [])

  if (toasts.length === 0) return null

  return (
    <div
      className="pointer-events-none fixed bottom-6 right-6 z-[100] flex flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastCard toast={toast} />
        </div>
      ))}
    </div>
  )
}
