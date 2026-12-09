import { X, AlertTriangle } from 'lucide-react'

export function Toast({ message, tone = 'amber', onDismiss }: { message: string; tone?: 'amber' | 'red'; onDismiss?: () => void }) {
  return (
    <div
      role={tone === 'red' ? 'alert' : 'status'}
      className={`flex max-w-md items-start gap-2 rounded-lg border px-3 py-2.5 text-sm shadow-xl shadow-black/40 ${tone === 'red' ? 'border-red-500/40 bg-red-950/90 text-red-100' : 'border-amber-400/40 bg-amber-950/90 text-amber-100'}`}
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
