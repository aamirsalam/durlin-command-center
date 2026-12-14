import { useEffect, useRef, useState } from 'react'
import { Upload, Download, Plus, MoreHorizontal, RotateCcw, Trash2, LogOut, Eraser } from 'lucide-react'
import { Button } from './ui/Button'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { SyncControl } from './SyncControl'
import type { CloudSync } from '../state/useCloudSync'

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
  const [confirm, setConfirm] = useState<'sample' | 'reset' | 'clear' | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    const onDoc = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-ink-900 font-display text-xl font-semibold text-gold-300 ring-1 ring-inset ring-gold-400/35">D</span>
        <div>
          <h1 className="flex items-baseline gap-1.5 leading-tight"><span className="font-display text-xl font-semibold text-ink-50">Durlin</span><span className="text-sm text-ink-400">Command Center</span></h1>
          <p className="text-xs text-ink-500">Business development, Kerala</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SyncControl sync={sync} />
        <Button onClick={onImport}><Upload aria-hidden className="size-4" />Import</Button>
        <Button onClick={onExport}><Download aria-hidden className="size-4" />Export</Button>
        <Button variant="primary" onClick={onQuickAdd}><Plus aria-hidden className="size-4" />Quick add</Button>
        <div ref={menuRef} className="relative">
          <Button variant="ghost" aria-label="More actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} className="px-2">
            <MoreHorizontal className="size-4" />
          </Button>
          {menu && (
            <div role="menu" className="popover-enter origin-top-right absolute right-0 z-30 mt-1 w-52 rounded-lg border border-ink-800 bg-ink-900 p-1 shadow-xl shadow-black/40">
              <button role="menuitem" type="button" onClick={() => { setMenu(false); setConfirm('sample') }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-300 hover:bg-ink-800">
                <Eraser aria-hidden className="size-4" />Remove sample data
              </button>
              <button role="menuitem" type="button" onClick={() => { setMenu(false); setConfirm('reset') }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-300 hover:bg-ink-800">
                <RotateCcw aria-hidden className="size-4" />Reset to sample data
              </button>
              <button role="menuitem" type="button" onClick={() => { setMenu(false); setConfirm('clear') }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-rose-300 hover:bg-rose-500/10">
                <Trash2 aria-hidden className="size-4" />Clear all data
              </button>
              {sync.email && (
                <button role="menuitem" type="button" onClick={() => { setMenu(false); sync.signOut() }} className="flex w-full items-center gap-2 rounded-md border-t border-ink-800 px-2 py-1.5 text-left text-sm text-ink-300 hover:bg-ink-800">
                  <LogOut aria-hidden className="size-4 shrink-0" /><span className="min-w-0 truncate" title={sync.email}>Sign out {sync.email}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={confirm === 'sample'}
        title="Remove sample data?"
        message="This deletes the sample tenders, leads and events that came with the app. Everything you added, imported or the daily search found stays."
        confirmLabel="Remove sample data"
        onCancel={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); onRemoveSample() }}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        title="Reset to sample data?"
        message="This replaces everything on this dashboard with the sample tenders, leads and events. Export first if you want to keep your data."
        confirmLabel="Reset"
        onCancel={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); onReset() }}
      />
      <ConfirmDialog
        open={confirm === 'clear'}
        title="Clear all data?"
        message="This deletes every tender, lead and event from this browser. It can't be undone unless you have an export."
        confirmLabel="Clear all"
        onCancel={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); onClear() }}
      />
    </header>
  )
}
