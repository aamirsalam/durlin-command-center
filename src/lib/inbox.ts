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
const STRIP = ['id', 'createdAt', 'updatedAt', 'source']

/**
 * Merges inbox suggestions into the store as `source: 'auto'` records.
 * Reuses the import rules: duplicates match existing records, deleted items stay deleted,
 * and your status, notes and checklist are never overwritten.
 * Every row comes back in `used`, readable or not, so the inbox empties either way.
 */
export function applyInbox(store: Store, rows: InboxRow[], now: Date): { store: Store; added: number; used: number[] } {
  const batches: ImportBatch[] = FEEDS.map((feed) => {
    const keep = (k: string) => !STRIP.includes(k) && (k === 'notes' || !USER_OWNED[feed].includes(k))
    const items: Normalized[] = rows
      .filter((r) => r.feed === feed && r.item && typeof r.item === 'object')
      .map((r) => {
        const raw = Object.fromEntries(Object.entries(r.item).filter(([k]) => keep(k)))
        const res = normalizeRow(feed, raw, r.id)
        return res.ok ? { ok: true, record: { ...res.record, source: 'auto' } } : res
      })
    return { feed, items }
  })
  const { store: next, report } = mergeImport(store, batches, now)
  return { store: next, added: FEEDS.reduce((n, f) => n + report[f].added, 0), used: rows.map((r) => r.id) }
}
