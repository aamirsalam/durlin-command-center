import { X, AlertTriangle } from 'lucide-react'

export function Toast({ message, tone = 'warning', onDismiss }: { message: string; tone?: 'warning' | 'danger'; onDismiss?: () => void }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex max-w-md items-start gap-2 rounded-lg border px-3 py-2.5 text-sm shadow-xl shadow-black/40 ${tone === 'danger' ? 'border-rose-500/40 bg-rose-950/90 text-rose-100' : 'border-apricot-400/40 bg-apricot-950/90 text-apricot-100'}`}
    >
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p className="flex-1">{message}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded p-0.5 opacity-70 hover:opacity-100">
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
