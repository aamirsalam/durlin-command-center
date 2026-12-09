import { Plus, Upload } from 'lucide-react'
import { Button } from './Button'

export function EmptyState({ text, onQuickAdd, onImport }: { text: string; onQuickAdd: () => void; onImport: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <p className="text-sm text-zinc-400">{text}</p>
      <div className="flex gap-2">
        <Button variant="primary" onClick={onQuickAdd}><Plus aria-hidden className="size-4" />Quick Add</Button>
        <Button onClick={onImport}><Upload aria-hidden className="size-4" />Import</Button>
      </div>
    </div>
  )
}
