import {
  PORTALS, DOMAINS, TENDER_STATUSES, CITIES, SIGNAL_TYPES, OUTREACH_STATUSES, newId,
} from '../../types'
import type { Feed, Tender, Lead, EventItem, ChecklistItem } from '../../types'
import { parseINR } from '../money'
import { parseDate } from '../dates'
import { webLink } from '../labels'
import type { RawRow } from './parse'

export type AnyPartial = Partial<Tender & Lead & EventItem>
export type Normalized = { ok: true; record: AnyPartial } | { ok: false; row: number; reason: string }

type Kind =
  | { t: 'str' }
  | { t: 'enum'; values: readonly string[] }
  | { t: 'url' }
  | { t: 'money' }
  | { t: 'date'; kind: 'deadline' | 'event' }
  | { t: 'bool' }
  | { t: 'score' }
  | { t: 'checklist' }
type Field = Kind & { req?: true }

const str: Field = { t: 'str' }
const req = (k: Kind): Field => ({ ...k, req: true })
const en = (values: readonly string[]): Kind => ({ t: 'enum', values })

const COMMON: Record<string, Field> = {
  id: str, createdAt: str, updatedAt: str, notes: str,
  source: en(['sample', 'manual', 'import', 'auto']),
}

const SCHEMA: Record<Feed, Record<string, Field>> = {
  tenders: {
    title: req(str), authority: req(str), portal: req(en(PORTALS)), domain: req(en(DOMAINS)),
    estimatedValue: { t: 'money' }, deadline: req({ t: 'date', kind: 'deadline' }),
    dpiitExemption: { t: 'bool' }, dpiitConfirmed: { t: 'bool' }, primeContractorMatch: { t: 'bool' },
    primeContractors: str, referenceNo: str, url: { t: 'url' }, status: en(TENDER_STATUSES),
  },
  leads: {
    company: req(str), city: req(en(CITIES)), signalType: req(en(SIGNAL_TYPES)), signalDetail: str,
    contactName: str, contactRole: str, contactEmail: str, contactPhone: str, contactLinkedIn: { t: 'url' },
    priorityScore: req({ t: 'score' }), outreachStatus: en(OUTREACH_STATUSES),
    meetingAt: { t: 'date', kind: 'deadline' },
  },
  events: {
    name: req(str), date: req({ t: 'date', kind: 'event' }), endDate: { t: 'date', kind: 'event' },
    location: req(str), organizer: str, targetAudience: req(str), url: { t: 'url' },
    checklist: { t: 'checklist' }, attending: { t: 'bool' },
  },
}

const isBlank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '')

function toChecklist(v: unknown): ChecklistItem[] | null {
  const items = typeof v === 'string' ? v.split('|') : Array.isArray(v) ? v : null
  if (!items) return null
  const out: ChecklistItem[] = []
  for (const it of items) {
    if (typeof it === 'string') {
      if (it.trim()) out.push({ id: newId(), text: it.trim(), done: false })
    } else if (it && typeof it === 'object' && typeof (it as ChecklistItem).text === 'string') {
      const c = it as Partial<ChecklistItem>
      out.push({ id: typeof c.id === 'string' ? c.id : newId(), text: c.text!.trim(), done: c.done === true })
    } else return null
  }
  return out
}

/** Converts one value; returns [value] or an error string. */
function convert(field: string, k: Kind, v: unknown): [unknown] | string {
  switch (k.t) {
    case 'str':
      return [String(v).trim()]
    case 'url': {
      const s = String(v).trim()
      const link = webLink(s) ? s : /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(s) ? webLink(`https://${s}`) : undefined
      return link ? [link] : `${field} "${v}" is not a web link`
    }
    case 'enum': {
      const hit = k.values.find((x) => x.toLowerCase() === String(v).trim().toLowerCase())
      return hit ? [hit] : `${field} "${v}" is not one of: ${k.values.join(', ')}`
    }
    case 'money': {
      const n = parseINR(v as string | number)
      return n === null || Number.isNaN(n) || n < 0 ? `${field} "${v}" is not an amount in INR` : [n]
    }
    case 'date': {
      const d = parseDate(String(v), k.kind)
      return d ? [d] : `${field} "${v}" is not a date this app can read`
    }
    case 'bool': {
      if (typeof v === 'boolean') return [v]
      const s = String(v).trim().toLowerCase()
      if (['yes', 'y', 'true', '1'].includes(s)) return [true]
      if (['no', 'n', 'false', '0'].includes(s)) return [false]
      return `${field} "${v}" should be Yes or No`
    }
    case 'score': {
      const n = Number(v)
      return Number.isInteger(n) && n >= 0 && n <= 100 ? [n] : `${field} "${v}" must be a whole number from 0 to 100`
    }
    case 'checklist': {
      const c = toChecklist(v)
      return c ? [c] : `${field} could not be read`
    }
  }
}

/** Validates and converts one raw row (spec §5, §8.3). Absent or blank fields are left out of the result. */
export function normalizeRow(feed: Feed, raw: RawRow, row: number): Normalized {
  const fields = { ...COMMON, ...SCHEMA[feed] }
  const record: Record<string, unknown> = {}
  for (const [name, f] of Object.entries(fields)) {
    const v = raw[name]
    if (isBlank(v)) {
      if (f.req) return { ok: false, row, reason: `${name} is required` }
      continue
    }
    const res = convert(name, f, v)
    if (typeof res === 'string') return { ok: false, row, reason: res }
    record[name] = res[0]
  }
  return { ok: true, record: record as AnyPartial }
}
