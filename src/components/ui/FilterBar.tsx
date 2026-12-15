import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export function FilterBar({ children, presetLabel, onClearPreset, shown, total }: {
  children: ReactNode
  presetLabel?: string
  onClearPreset: () => void
  shown: number
  total: number
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 py-3">
      {presetLabel && (
        <span className="inline-flex items-center gap-1 rounded-md bg-gold-400/10 py-1 pl-2 pr-1 text-xs text-gold-200 ring-1 ring-inset ring-gold-400/30">
          {presetLabel}
          <button type="button" aria-label={`Remove filter: ${presetLabel}`} onClick={onClearPreset} className="tap rounded p-0.5 hover:bg-gold-400/20">
            <X aria-hidden className="size-3" />
          </button>
        </span>
      )}
      {children}
      <span role="status" className="ml-auto text-xs tabular-nums text-ink-500">{shown === total ? `${total} ${total === 1 ? 'item' : 'items'}` : `${shown} of ${total}`}</span>
    </div>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="tap inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-ink-700/80 bg-ink-900 px-2 py-1 text-xs text-ink-300 hover:border-ink-600 has-checked:border-gold-400/40 has-checked:text-gold-200">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-3.5 accent-gold-400" />
      {label}
    </label>
  )
}
