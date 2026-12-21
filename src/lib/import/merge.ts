import { DEFAULT_CHECKLIST, USER_OWNED, newId } from '../../types'
import type { Feed, Store, AnyRecord, ChecklistItem, Lead, LeadWin } from '../../types'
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
    if (r.company) keys.push(...companyNames(r.company).map((n) => `leads:co:${n}`))
  } else if (r.name && r.date) {
    keys.push(`events:nd:${norm(r.name)}|${istDate(r.date)}`)
  }
  return keys
}

const LEGAL = new Set(['p', 'pvt', 'private', 'ltd', 'limited', 'llp', 'inc', 'co', 'corp'])
const bare = (s: string) => {
  const w = norm(s.replace(/&/g, ' and ')).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  while (w.length > 1 && LEGAL.has(w[w.length - 1])) w.pop()
  return w.join(' ')
}

/**
 * The names a company goes by, so the daily search can't re-add it with a new suffix or city:
 * "Cezen Technologies Pvt Ltd" is "cezen technologies", and "Kerala State Electronics
 * Development Corporation Ltd (Keltron)" is also "keltron". A one-word name in brackets is a short name.
 */
export function companyNames(company: string): string[] {
  const inside = [...company.matchAll(/\(([^)]*)\)/g)].map((m) => bare(m[1])).filter((n) => n && !n.includes(' ') && !LEGAL.has(n))
  const names = [bare(company.replace(/\([^)]*\)/g, ' ')), ...inside].filter((n) => n.length >= 3)
  return [...new Set(names)]
}

const isName = (k: string) => k.startsWith('leads:co:')

/** Deleted leads from before name keys existed only left company|city: read their names from it. */
function withNames(deleted: string[]): Set<string> {
  const out = new Set(deleted)
  for (const k of deleted) {
    if (!k.startsWith('leads:cc:')) continue
    const company = k.slice('leads:cc:'.length, k.lastIndexOf('|'))
    companyNames(company).forEach((n) => out.add(`leads:co:${n}`))
  }
  return out
}

const FILLER = new Set(['and', 'for', 'the', 'with', 'from'])
const GENERIC_BUYER = new Set(['government', 'govt', 'department', 'ministry', 'limited', 'ltd', 'india', 'general', 'office'])
const words = (s: unknown) => new Set(norm(String(s ?? '')).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !FILLER.has(w)))

/** Share of the shorter text's words that the longer one also has. */
function overlap(a: unknown, b: unknown, skip = new Set<string>()): number {
  const [short, long] = [words(a), words(b)].map((s) => new Set([...s].filter((w) => !skip.has(w)))).sort((x, y) => x.size - y.size)
  return short.size ? [...short].filter((w) => long.has(w)).length / short.size : 0
}

/** The daily search finds one tender or event on several websites, reworded. Links alone prove nothing: listing pages are shared. */
function looksSame(feed: Feed, a: AnyPartial, b: AnyPartial): boolean {
  const sameUrl = !!a.url && a.url === b.url
  if (feed === 'tenders') {
    if (a.referenceNo && b.referenceNo) return false // the exact match already compared these
    if (!a.deadline || !b.deadline || istDate(a.deadline) !== istDate(b.deadline)) return false
    return overlap(a.title, b.title) >= 0.8 && (sameUrl || overlap(a.authority, b.authority, GENERIC_BUYER) >= 0.6)
  }
  if (feed === 'events') {
    const days = Math.abs(new Date(a.date ?? NaN).getTime() - new Date(b.date ?? NaN).getTime()) / 86_400_000
    return sameUrl && days <= 7 && overlap(a.name, b.name) >= 0.8
  }
  return false
}

export const newRecordDefaults = (feed: Feed): AnyPartial =>
  feed === 'tenders'
    ? { status: 'New', estimatedValue: null, primeContractorMatch: false }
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
  const deleted = withNames(store.deleted)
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
      const exact = keys.filter((k) => !isName(k)).map((k) => index.get(k)).find((i) => i !== undefined)
      // Same company under another name or city: treat it like a look-alike and only fill gaps.
      let hit = exact ?? keys.filter(isName).map((k) => index.get(k)).find((i) => i !== undefined)
      if (hit === undefined && inc.source === 'auto' && !keys.some((k) => deleted.has(k))) {
        const alike = list.flatMap((r, i) => (looksSame(feed, r as AnyPartial, inc) ? [i] : []))
        if (alike.length === 1) hit = alike[0] // more than one: don't guess
      }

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
      if (feed === 'leads' && inc.source === 'auto') {
        // The daily search found this company again: keep what's there, fill blanks, and log new work as a win.
        const lead = cur as unknown as Lead
        const found = inc as Partial<Lead>
        const gaps: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(inc)) if (!META.includes(k) && isAtDefault(k, cur[k]) && !isAtDefault(k, v)) gaps[k] = v
        const seen = [lead.signalDetail, ...(lead.wins ?? []).map((w) => w.signalDetail)].map((d) => norm(d ?? ''))
        const win: LeadWin | undefined =
          found.signalDetail && !('signalDetail' in gaps) && !seen.includes(norm(found.signalDetail))
            ? { at: stamp, signalType: found.signalType ?? lead.signalType, signalDetail: found.signalDetail, priorityScore: found.priorityScore, notes: found.notes }
            : undefined
        if (!win && Object.keys(gaps).length === 0) {
          rep.unchanged++
          continue
        }
        const rec = {
          ...lead,
          ...gaps,
          ...(win && { wins: [...(lead.wins ?? []), win], priorityScore: Math.max(lead.priorityScore, found.priorityScore ?? 0) }),
          updatedAt: stamp,
        } as Lead
        list[hit] = rec
        matchKeys(feed, rec).forEach((k) => index.set(k, hit))
        rep.updated++
        continue
      }
      const patch: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(inc)) {
        if (META.includes(k)) continue
        if (exact === undefined && !isAtDefault(k, cur[k])) continue // a look-alike only fills gaps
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

export interface DuplicatePair {
  feed: Feed
  /** The suggested record to keep: it has the bid number, or more details. */
  keep: AnyRecord
  drop: AnyRecord
}

export const pairKey = (p: DuplicatePair) => `${p.keep.id}|${p.drop.id}`

type Row = Record<string, unknown>
const filled = (r: AnyRecord) => Object.entries(r).filter(([k, v]) => !META.includes(k) && !isAtDefault(k, v)).length
const score = (r: AnyRecord) => ('referenceNo' in r && r.referenceNo ? 1000 : 0) + filled(r)
const progress = (v: unknown) => (Array.isArray(v) ? (v as ChecklistItem[]).filter((c) => c.done).length : 0)

/** Records already on the dashboard that are the same item twice: same key, or the look-alike rule the daily search uses. */
export function findDuplicates(store: Store): DuplicatePair[] {
  const pairs: DuplicatePair[] = []
  for (const feed of ['tenders', 'leads', 'events'] as Feed[]) {
    const list = store[feed] as AnyRecord[]
    const keys = list.map((r) => matchKeys(feed, r).filter((k) => !k.startsWith(`${feed}:id:`)))
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]]
        if (!keys[i].some((k) => keys[j].includes(k)) && !looksSame(feed, a as AnyPartial, b as AnyPartial)) continue
        const bFirst = score(b) > score(a) || (score(b) === score(a) && b.createdAt < a.createdAt)
        pairs.push(bFirst ? { feed, keep: b, drop: a } : { feed, keep: a, drop: b })
      }
    }
  }
  return pairs
}

/** The kept record, with gaps filled from the other one. Its own values stay; both sets of notes and your progress survive. */
export function mergeInto(keep: AnyRecord, drop: AnyRecord): AnyRecord {
  const out: Row = { ...keep }
  for (const [k, v] of Object.entries(drop as unknown as Row)) {
    if (META.includes(k) || isAtDefault(k, v)) continue
    if (k === 'notes' && out.notes && !String(out.notes).includes(String(v))) out.notes = `${out.notes}\n\n${v}`
    else if (k === 'checklist') { if (progress(v) > progress(out.checklist)) out.checklist = v }
    else if (isAtDefault(k, out[k])) out[k] = v
  }
  return out as unknown as AnyRecord
}
