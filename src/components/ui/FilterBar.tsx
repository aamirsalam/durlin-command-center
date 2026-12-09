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
        <span className="inline-flex items-center gap-1 rounded-md bg-cyan-400/10 py-1 pl-2 pr-1 text-xs text-cyan-200 ring-1 ring-inset ring-cyan-400/30">
          {presetLabel}
          <button type="button" aria-label={`Remove filter: ${presetLabel}`} onClick={onClearPreset} className="rounded p-0.5 hover:bg-cyan-400/20">
            <X className="size-3" />
          </button>
        </span>
      )}
      {children}
      <span className="ml-auto text-xs tabular-nums text-zinc-500">{shown === total ? `${total} items` : `${shown} of ${total}`}</span>
    </div>
  )
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-700/80 bg-zinc-900 px-2 py-1 text-xs text-zinc-300 hover:border-zinc-600 has-checked:border-cyan-400/40 has-checked:text-cyan-200">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-3 accent-cyan-400" />
      {label}
    </label>
  )
}
