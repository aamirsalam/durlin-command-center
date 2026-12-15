import { StickyNote, TriangleAlert } from 'lucide-react'
import type { AnyRecord } from '../types'
import { needsCheck } from '../lib/labels'
import { Badge } from './ui/Badge'

/** Says a row has notes, and whether they warn about something unconfirmed. */
export function NotesBadge({ record }: { record: AnyRecord }) {
  if (!record.notes) return null
  return needsCheck(record)
    ? <Badge tone="warning" title={record.notes}><TriangleAlert aria-hidden className="size-3" />Check notes</Badge>
    : <Badge title={record.notes}><StickyNote aria-hidden className="size-3" />Notes</Badge>
}
