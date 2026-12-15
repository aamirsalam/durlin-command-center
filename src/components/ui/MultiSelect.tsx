import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { cx } from './cx'

export function MultiSelect({ label, options, value, onChange }: {
  label: string
  options: readonly string[]
  value: string[]
  onChange: (v: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  const summary = value.length === 0 ? 'All' : value.length === 1 ? value[0] : `${value.length} selected`

  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          'tap inline-flex items-center gap-1.5 rounded-md border bg-ink-900 py-1 pl-2 pr-1.5 text-xs hover:border-ink-600',
          value.length ? 'border-gold-400/40 text-gold-200' : 'border-ink-700/80 text-ink-300',
        )}
      >
        <span className="text-ink-500">{label}:</span> {summary}
        <ChevronDown aria-hidden className="size-3.5 text-ink-500" />
      </button>
      {open && (
        <div id={id} role="group" aria-label={label} className="popover-enter origin-top-left absolute left-0 z-30 mt-1 min-w-52 max-sm:fixed max-sm:inset-x-4 rounded-lg border border-ink-800 bg-ink-900 p-1 shadow-xl shadow-black/40">
          {options.map((o) => (
            <label key={o} className="tap flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-ink-300 hover:bg-ink-800">
              <input type="checkbox" className="peer sr-only" checked={value.includes(o)} onChange={() => toggle(o)} />
              <span className="grid size-3.5 place-items-center rounded border border-ink-600 peer-checked:border-gold-400 peer-checked:bg-gold-400 peer-focus-visible:outline-2 peer-focus-visible:outline-gold-400">
                {value.includes(o) && <Check className="size-3 text-ink-950" strokeWidth={3} />}
              </span>
              {o}
            </label>
          ))}
          {value.length > 0 && (
            <button type="button" onClick={() => onChange([])} className="tap mt-1 w-full rounded-md px-2 py-1 text-left text-xs text-ink-500 hover:bg-ink-800 hover:text-ink-300">
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  )
}
