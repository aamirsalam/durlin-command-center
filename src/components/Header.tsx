import { useEffect, useRef, useState } from 'react'
import { Upload, Download, Plus, MoreHorizontal, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from './ui/Button'
import { ConfirmDialog } from './ui/ConfirmDialog'

export function Header({ onImport, onExport, onQuickAdd, onReset, onClear }: {
  onImport: () => void
  onExport: () => void
  onQuickAdd: () => void
  onReset: () => void
  onClear: () => void
}) {
  const [menu, setMenu] = useState(false)
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null)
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
        <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-cyan-400 to-emerald-400 text-sm font-bold text-zinc-950">D</span>
        <div>
          <h1 className="text-[15px] font-semibold leading-tight text-zinc-50">Durlin <span className="font-normal text-zinc-400">Command Center</span></h1>
          <p className="text-xs text-zinc-500">Business development, Kerala</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button onClick={onImport}><Upload aria-hidden className="size-4" />Import</Button>
        <Button onClick={onExport}><Download aria-hidden className="size-4" />Export</Button>
        <Button variant="primary" onClick={onQuickAdd}><Plus aria-hidden className="size-4" />Quick Add</Button>
        <div ref={menuRef} className="relative">
          <Button variant="ghost" aria-label="More actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)} className="px-2">
            <MoreHorizontal className="size-4" />
          </Button>
          {menu && (
            <div role="menu" className="popover-enter origin-top-right absolute right-0 z-30 mt-1 w-52 rounded-lg border border-zinc-800 bg-zinc-900 p-1 shadow-xl shadow-black/40">
              <button role="menuitem" type="button" onClick={() => { setMenu(false); setConfirm('reset') }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800">
                <RotateCcw aria-hidden className="size-4" />Reset to sample data
              </button>
              <button role="menuitem" type="button" onClick={() => { setMenu(false); setConfirm('clear') }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-red-300 hover:bg-red-500/10">
                <Trash2 aria-hidden className="size-4" />Clear all data
              </button>
            </div>
          )}
        </div>
      </div>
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
