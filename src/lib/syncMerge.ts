import type { AnyRecord, Feed, Store } from '../types'

const FEEDS: Feed[] = ['tenders', 'leads', 'events']
type Row = Record<string, unknown>

/** JSON with sorted keys: Postgres jsonb reorders them, so plain JSON would report false differences. */
export const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x))

export const sameData = (a: unknown, b: unknown) => a === b || stable(a) === stable(b)

const editedAt = (r: AnyRecord) => Date.parse(r.updatedAt) || 0

/** Both sides changed the record: keep each side's field edits; the later edit wins a shared field. */
function mergeRecord(base: AnyRecord | undefined, local: AnyRecord, remote: AnyRecord): AnyRecord {
  if (sameData(local, remote)) return remote
  const [newer, older] = editedAt(local) >= editedAt(remote) ? [local, remote] : [remote, local]
  if (!base) return newer
  const [b, n, o] = [base, newer, older] as unknown as Row[]
  const out: Row = {}
  for (const k of new Set([...Object.keys(o), ...Object.keys(n)])) {
    const v = sameData(n[k], b[k]) ? o[k] : n[k]
    if (v !== undefined) out[k] = v
  }
  return out as unknown as AnyRecord
}

/**
 * Three-way merge of this device's store with the cloud's.
 * `base` is the last copy both agreed on, or null when that isn't known: then nothing is dropped
 * unless it was explicitly deleted.
 */
export function mergeStores(base: Store | null, local: Store, remote: Store): Store {
  // A tombstone in the common copy that one side lacks was lifted there (Reset to sample data).
  const [was, lDel, rDel] = [new Set(base?.deleted), new Set(local.deleted), new Set(remote.deleted)]
  const deleted = [...new Set([...rDel, ...lDel])].filter((k) => !was.has(k) || (lDel.has(k) && rDel.has(k)))
  const gone = new Set(deleted)
  const out: Store = { version: 1, tenders: [], leads: [], events: [], deleted }
  for (const feed of FEEDS) {
    const index = (s: Store | null) => new Map(((s?.[feed] ?? []) as AnyRecord[]).map((r) => [r.id, r]))
    const [b, l, r] = [index(base), index(local), index(remote)]
    const keep: AnyRecord[] = []
    for (const id of new Set([...r.keys(), ...l.keys()])) {
      if (gone.has(`${feed}:id:${id}`)) continue
      const [bb, ll, rr] = [b.get(id), l.get(id), r.get(id)]
      if (ll && rr) keep.push(mergeRecord(bb, ll, rr))
      // Missing on one side: removed there if the common copy had it, unless the other side edited it since.
      else if (!bb || !sameData(bb, ll ?? rr)) keep.push((ll ?? rr)!)
    }
    ;(out[feed] as AnyRecord[]) = keep
  }
  return out
}
