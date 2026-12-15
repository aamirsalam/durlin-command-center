import type { ReactNode } from 'react'
import { X, AlertTriangle } from 'lucide-react'

export function Toast({ message, children, tone = 'warning', action, onDismiss }: {
  message: string
  children?: ReactNode
  tone?: 'warning' | 'danger'
  action?: { label: string; onClick: () => void }
  onDismiss?: () => void
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`toast-enter flex max-w-md items-start gap-2 rounded-lg border px-3 py-2.5 text-sm shadow-xl shadow-black/40 ${tone === 'danger' ? 'border-rose-500/40 bg-rose-950/95 text-rose-100' : 'border-apricot-400/40 bg-apricot-950/95 text-apricot-100'}`}
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere">{message}</p>
        {children}
        {action && <button type="button" onClick={action.onClick} className="tap mt-1 rounded font-medium underline underline-offset-2 hover:no-underline">{action.label}</button>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="tap rounded p-0.5 opacity-80 hover:opacity-100">
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  )
}
