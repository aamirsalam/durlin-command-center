import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Upload, Download, Plus, MoreHorizontal, RotateCcw, Trash2, LogOut, Eraser } from 'lucide-react'
import { Button } from './ui/Button'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { cx } from './ui/cx'
import { SyncControl } from './SyncControl'
import type { CloudSync } from '../state/useCloudSync'

type Danger = 'sample' | 'reset' | 'clear'

export function Header({ onImport, onExport, onQuickAdd, onReset, onClear, onRemoveSample, sync }: {
  onImport: () => void
  onExport: () => void
  onQuickAdd: () => void
  onReset: () => void
  onClear: () => void
  onRemoveSample: () => void
  sync: CloudSync
}) {
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState<Danger | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  // Import and Export are in the menu on phones only, so skip whichever items are hidden.
  const items = () => [...(listRef.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])].filter((x) => getComputedStyle(x).display !== 'none')

  useEffect(() => {
    if (!menu) return
    items()[0]?.focus()
    const onDoc = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false)
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [menu])

  const onMenuKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Tab') return setMenu(false)
    if (e.key === 'Escape') {
      setMenu(false)
      triggerRef.current?.focus()
      return
    }
    const all = items()
    const at = all.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at + all.length - 1) % all.length, Home: 0, End: all.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    all[to].focus()
  }
  const pick = (then: () => void) => () => {
    setMenu(false)
    // Dialogs return focus to whatever had it, so hand it back before opening one.
    triggerRef.current?.focus()
    then()
  }

  const where = sync.email ? 'on all your signed-in devices' : 'in this browser'
  const COPY: Record<Danger, { title: string; message: string; label: string; run: () => void }> = {
    sample: {
      title: 'Remove sample data?',
      message: `This deletes the sample tenders, leads and events that came with the app ${where}. Everything you added, imported or the daily search found stays.`,
      label: 'Remove sample data',
      run: onRemoveSample,
    },
    reset: {
      title: 'Reset to sample data?',
      message: `This replaces every tender, lead and event ${where} with the sample ones. Export first if you want to keep your data.`,
      label: 'Reset',
      run: onReset,
    },
    clear: {
      title: 'Clear all data?',
      message: `This deletes every tender, lead and event ${where}. It can't be undone unless you have an export.`,
      label: 'Clear all',
      run: onClear,
    },
  }
  const copy = confirm && COPY[confirm]
  const item = 'tap flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-ink-300 hover:bg-ink-800'

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-ink-900 font-display text-xl font-semibold text-gold-300 ring-1 ring-inset ring-gold-400/35">D</span>
        <div>
          <h1 className="flex items-baseline gap-1.5 leading-tight"><span className="font-display text-xl font-semibold text-ink-50">Durlin</span><span className="text-sm text-ink-400">Command Center</span></h1>
          <p className="text-xs text-ink-500">Business development, Kerala</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
        <div className="flex min-w-0 items-center max-sm:mr-auto"><SyncControl sync={sync} /></div>
        <Button onClick={onImport} className="max-sm:hidden!"><Upload aria-hidden className="size-4" />Import</Button>
        <Button onClick={onExport} className="max-sm:hidden!"><Download aria-hidden className="size-4" />Export</Button>
        <Button variant="primary" onClick={onQuickAdd}><Plus aria-hidden className="size-4" />Quick add</Button>
        <div ref={menuRef} className="relative">
          <Button ref={triggerRef} variant="ghost" aria-label="More actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} className="px-2">
            <MoreHorizontal aria-hidden className="size-4" />
          </Button>
          {menu && (
            <div ref={listRef} role="menu" aria-label="More actions" onKeyDown={onMenuKey} className="popover-enter origin-top-right absolute right-0 z-30 mt-1 w-56 rounded-lg border border-ink-800 bg-ink-900 p-1 shadow-xl shadow-black/40">
              <button role="menuitem" tabIndex={-1} type="button" onClick={pick(onImport)} className={cx(item, 'sm:hidden')}>
                <Upload aria-hidden className="size-4" />Import
              </button>
              <button role="menuitem" tabIndex={-1} type="button" onClick={pick(onExport)} className={cx(item, 'sm:hidden')}>
                <Download aria-hidden className="size-4" />Export
              </button>
              <button role="menuitem" tabIndex={-1} type="button" onClick={pick(() => setConfirm('sample'))} className={item}>
                <Eraser aria-hidden className="size-4" />Remove sample data
              </button>
              <button role="menuitem" tabIndex={-1} type="button" onClick={pick(() => setConfirm('reset'))} className={item}>
                <RotateCcw aria-hidden className="size-4" />Reset to sample data
              </button>
              <button role="menuitem" tabIndex={-1} type="button" onClick={pick(() => setConfirm('clear'))} className={cx(item, 'text-rose-300! hover:bg-rose-500/10!')}>
                <Trash2 aria-hidden className="size-4" />Clear all data
              </button>
              {sync.email && (
                <button role="menuitem" tabIndex={-1} type="button" onClick={pick(() => void sync.signOut())} className={cx(item, 'border-t border-ink-800')}>
                  <LogOut aria-hidden className="size-4 shrink-0" /><span className="min-w-0 truncate" title={sync.email}>Sign out {sync.email}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {copy && (
        <ConfirmDialog
          open
          title={copy.title}
          message={copy.message}
          confirmLabel={copy.label}
          onCancel={() => setConfirm(null)}
          onConfirm={() => { setConfirm(null); copy.run() }}
        />
      )}
    </header>
  )
}
