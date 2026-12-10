import Papa from 'papaparse'
import type { Feed } from '../../types'

export type RawRow = Record<string, unknown>

export interface ParsedBatch {
  file: string
  feed: Feed | null
  rows: RawRow[]
  error?: string
}

const FEEDS: Feed[] = ['tenders', 'leads', 'events']

// Canonical field → extra accepted header labels (spec §8.3). Canonical names are always accepted.
const LABELS: Record<string, string[]> = {
  title: ['Tender Title'],
  authority: ['Issuing Authority'],
  estimatedValue: ['Estimated Value', 'Value'],
  dpiitExemption: ['DPIIT/Startup Exemption', 'DPIIT Exemption', 'Startup Exemption', 'DPIIT'],
  primeContractorMatch: ['Prime Contractor Match', 'Prime Match'],
  primeContractors: ['Prime Contractors'],
  referenceNo: ['Reference No', 'Tender ID', 'Reference'],
  status: ['Action Status'],
  company: ['Company Name'],
  signalType: ['Signal Type', 'Signal'],
  signalDetail: ['Signal Detail'],
  contactName: ['Decision Maker Contact', 'Decision Maker', 'Contact Name'],
  contactRole: ['Contact Role', 'Role'],
  contactEmail: ['Contact Email', 'Email'],
  contactPhone: ['Contact Phone', 'Phone'],
  contactLinkedIn: ['Contact LinkedIn', 'LinkedIn'],
  priorityScore: ['Priority Score', 'Priority'],
  outreachStatus: ['Outreach Status'],
  meetingAt: ['Meeting At', 'Meeting'],
  name: ['Event Name'],
  endDate: ['End Date'],
  targetAudience: ['Target Audience', 'Audience'],
  checklist: ['Prep Checklist'],
  createdAt: [], updatedAt: [], source: [], id: [], portal: [], domain: [], deadline: [], url: [],
  notes: [], city: [], date: [], location: [], organizer: [], attending: [],
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const ALIASES = new Map<string, string>()
for (const [field, labels] of Object.entries(LABELS)) {
  for (const l of [field, ...labels]) ALIASES.set(squash(l), field)
}

export const canonicalKey = (header: string) => ALIASES.get(squash(header)) ?? header.trim()

const canonicalRow = (row: RawRow): RawRow =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [canonicalKey(k), v]))

export function detectFeed(keys: string[]): Feed | null {
  const has = (...ks: string[]) => ks.every((k) => keys.includes(k))
  if (has('title', 'portal')) return 'tenders'
  if (has('company', 'city')) return 'leads'
  if (has('name', 'location')) return 'events'
  return null
}

export function parseFile(name: string, text: string): ParsedBatch[] {
  const body = text.replace(/^﻿/, '')
  if (/\.json$/i.test(name) || /^\s*[[{]/.test(body)) {
    let data: unknown
    try {
      data = JSON.parse(body)
    } catch (e) {
      return [{ file: name, feed: null, rows: [], error: `Not valid JSON: ${(e as Error).message}` }]
    }
    const obj = data as Record<string, unknown>
    const batches = FEEDS.filter((f) => Array.isArray(obj?.[f])).map((feed) => ({
      file: name,
      feed,
      rows: (obj[feed] as RawRow[]).map((r) => canonicalRow(r ?? {})),
    }))
    return batches.length
      ? batches
      : [{ file: name, feed: null, rows: [], error: 'JSON must be an object with "tenders", "leads" and/or "events" arrays.' }]
  }

  const res = Papa.parse<RawRow>(body, { header: true, skipEmptyLines: 'greedy', transformHeader: canonicalKey })
  const keys = res.meta.fields ?? []
  const error = res.errors.find((e) => e.type !== 'FieldMismatch')?.message
  return [{ file: name, feed: detectFeed(keys), rows: res.data, ...(error ? { error } : {}) }]
}
