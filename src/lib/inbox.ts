import { USER_OWNED, type Feed, type Store } from '../types'
import { normalizeRow, type Normalized } from './import/normalize'
import { mergeImport, type ImportBatch } from './import/merge'

/** One row of the Supabase `inbox` table, written by the daily search agent. */
export interface InboxRow {
  id: number
  feed: Feed
  item: Record<string, unknown>
}

const FEEDS: Feed[] = ['tenders', 'leads', 'events']
// The agent only suggests content; who owns the record and its progress stays with the user.
const STRIP = ['id', 'createdAt', 'updatedAt', 'source', 'dpiitConfirmed']

/** A suggestion the dashboard couldn't read. It stays in the inbox until you discard it. */
export interface UnreadRow {
  id: number
  label: string
  reason: string
}

const labelOf = (item: unknown) => {
  const i = (item ?? {}) as Record<string, unknown>
  return String(i.title ?? i.company ?? i.name ?? 'Untitled item')
}

/**
 * Merges inbox suggestions into the store as `source: 'auto'` records.
 * Reuses the import rules: duplicates match existing records, deleted items stay deleted,
 * and your status, notes and checklist are never overwritten.
 * The record id comes from the inbox row, so two devices reading the same row add one record, not two.
 * `used` lists rows that are safe to clear once the store is saved; unreadable rows come back in `unread`.
 */
export function applyInbox(store: Store, rows: InboxRow[], now: Date): { store: Store; added: number; used: number[]; unread: UnreadRow[] } {
  const unread: UnreadRow[] = []
  const used: number[] = []
  const items: Record<Feed, Normalized[]> = { tenders: [], leads: [], events: [] }
  for (const r of rows) {
    if (!FEEDS.includes(r.feed) || !r.item || typeof r.item !== 'object') {
      unread.push({ id: r.id, label: labelOf(r.item), reason: 'not a tender, lead or event' })
      continue
    }
    // `false` from the search only means it couldn't confirm the exemption.
    const unknown = (k: string) => k === 'dpiitExemption' && (r.item[k] === false || r.item[k] === 'false')
    const keep = (k: string) => !unknown(k) && !STRIP.includes(k) && (k === 'notes' || !USER_OWNED[r.feed].includes(k))
    const res = normalizeRow(r.feed, Object.fromEntries(Object.entries(r.item).filter(([k]) => keep(k))), r.id)
    if (res.ok) {
      items[r.feed].push({ ok: true, record: { ...res.record, id: `inbox-${r.id}`, source: 'auto' } })
      used.push(r.id)
    } else unread.push({ id: r.id, label: labelOf(r.item), reason: res.reason })
  }
  const batches: ImportBatch[] = FEEDS.map((feed) => ({ feed, items: items[feed] }))
  const { store: next, report } = mergeImport(store, batches, now)
  return { store: next, added: FEEDS.reduce((n, f) => n + report[f].added, 0), used, unread }
}
