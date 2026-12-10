import { DEFAULT_CHECKLIST, USER_OWNED, newId } from '../../types'
import type { Feed, Store, AnyRecord } from '../../types'
import { norm } from '../text'
import { istDate } from '../dates'
import type { AnyPartial, Normalized } from './normalize'

export interface FeedReport {
  added: number
  updated: number
  unchanged: number
  skippedDeleted: number
  invalid: { row: number; reason: string }[]
}

export interface ImportBatch {
  feed: Feed
  items: Normalized[]
}

/** Keys used to recognise the same record across imports, in spec §8.4 order. */
export function matchKeys(feed: Feed, r: AnyPartial): string[] {
  const keys: string[] = []
  if (r.id) keys.push(`${feed}:id:${r.id}`)
  if (feed === 'tenders') {
    if (r.referenceNo) keys.push(`tenders:ref:${norm(r.referenceNo)}`)
    if (r.title && r.authority) keys.push(`tenders:ta:${norm(r.title)}|${norm(r.authority)}`)
  } else if (feed === 'leads') {
    if (r.company && r.city) keys.push(`leads:cc:${norm(r.company)}|${norm(r.city)}`)
  } else if (r.name && r.date) {
    keys.push(`events:nd:${norm(r.name)}|${istDate(r.date)}`)
  }
  return keys
}

export const newRecordDefaults = (feed: Feed): AnyPartial =>
  feed === 'tenders'
    ? { status: 'New', estimatedValue: null, dpiitExemption: false, primeContractorMatch: false }
    : feed === 'leads'
      ? { outreachStatus: 'Not Contacted' }
      : { checklist: DEFAULT_CHECKLIST.map((text) => ({ id: newId(), text, done: false })), attending: false }

const DEFAULT_OWNED: Record<string, unknown> = { status: 'New', outreachStatus: 'Not Contacted', attending: false }
const isAtDefault = (key: string, v: unknown) =>
  v === undefined || v === null || v === '' || (key in DEFAULT_OWNED && DEFAULT_OWNED[key] === v)

const META = ['id', 'createdAt', 'updatedAt', 'source']
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Merges validated import items into a copy of the store (spec §8.4). Pure. */
export function mergeImport(store: Store, batches: ImportBatch[], now: Date): { store: Store; report: Record<Feed, FeedReport> } {
  const stamp = now.toISOString()
  const next: Store = { ...store, tenders: [...store.tenders], leads: [...store.leads], events: [...store.events] }
  const deleted = new Set(store.deleted)
  const blank = (): FeedReport => ({ added: 0, updated: 0, unchanged: 0, skippedDeleted: 0, invalid: [] })
  const report: Record<Feed, FeedReport> = { tenders: blank(), leads: blank(), events: blank() }

  const indexes = {} as Record<Feed, Map<string, number>>
  for (const feed of ['tenders', 'leads', 'events'] as Feed[]) {
    indexes[feed] = new Map()
    ;(next[feed] as AnyRecord[]).forEach((r, i) => matchKeys(feed, r).forEach((k) => indexes[feed].set(k, i)))
  }

  for (const { feed, items } of batches) {
    const list = next[feed] as AnyRecord[]
    const index = indexes[feed]
    const owned = USER_OWNED[feed]
    const rep = report[feed]

    for (const item of items) {
      if (!item.ok) {
        rep.invalid.push({ row: item.row, reason: item.reason })
        continue
      }
      const inc = item.record
      const keys = matchKeys(feed, inc)
      const hit = keys.map((k) => index.get(k)).find((i) => i !== undefined)

      if (hit === undefined) {
        if (keys.some((k) => deleted.has(k))) {
          rep.skippedDeleted++
          continue
        }
        const rec = { ...newRecordDefaults(feed), id: newId(), createdAt: stamp, updatedAt: stamp, source: 'import', ...inc } as AnyRecord
        list.push(rec)
        matchKeys(feed, rec).forEach((k) => index.set(k, list.length - 1))
        rep.added++
        continue
      }

      const cur = list[hit] as unknown as Record<string, unknown>
      const patch: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(inc)) {
        if (META.includes(k)) continue
        if (owned.includes(k)) {
          if (k !== 'checklist' && isAtDefault(k, cur[k]) && !same(cur[k], v)) patch[k] = v
        } else if (!same(cur[k], v)) patch[k] = v
      }
      if (Object.keys(patch).length === 0) {
        rep.unchanged++
        continue
      }
      const rec = { ...cur, ...patch, updatedAt: stamp } as unknown as AnyRecord
      list[hit] = rec
      matchKeys(feed, rec).forEach((k) => index.set(k, hit))
      rep.updated++
    }
  }
  return { store: next, report }
}
