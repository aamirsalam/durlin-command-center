import { buildSampleData } from './sampleData'
import { PORTALS, DOMAINS, CITIES } from '../types'

const now = new Date('2026-12-10T04:30:00Z')
const H = 3600_000
const s = buildSampleData(now)
const inMs = (iso: string) => Date.parse(iso) - now.getTime()

test('counts and source', () => {
  expect([s.tenders.length, s.leads.length, s.events.length]).toEqual([14, 12, 6])
  expect([...s.tenders, ...s.leads, ...s.events].every((r) => r.source === 'sample')).toBe(true)
  expect(s.deleted).toEqual([])
})

test('covers every portal, domain and city', () => {
  // The catch-all values exist for imported and auto-found items; the sample doesn't need them.
  for (const p of PORTALS.filter((x) => x !== 'Other government')) expect(s.tenders.some((t) => t.portal === p)).toBe(true)
  for (const d of DOMAINS) expect(s.tenders.some((t) => t.domain === d)).toBe(true)
  for (const c of CITIES.filter((x) => x !== 'Other')) expect(s.leads.some((l) => l.city === c)).toBe(true)
})

test('deadline spread makes countdowns live', () => {
  const ms = s.tenders.map((t) => inMs(t.deadline))
  expect(ms.filter((m) => m > 0 && m <= 72 * H).length).toBeGreaterThanOrEqual(2)
  expect(ms.filter((m) => m > 72 * H && m <= 168 * H).length).toBeGreaterThanOrEqual(2)
  expect(ms.filter((m) => m <= 0).length).toBeGreaterThanOrEqual(2)
})

test('has prime matches, a past event and a future meeting', () => {
  expect(s.tenders.filter((t) => t.primeContractorMatch).length).toBeGreaterThanOrEqual(2)
  expect(s.events.some((e) => inMs(e.date) < 0)).toBe(true)
  expect(s.leads.some((l) => l.outreachStatus === 'Meeting Scheduled' && l.meetingAt && inMs(l.meetingAt) > 0)).toBe(true)
})

test('ids are unique', () => {
  const ids = [...s.tenders, ...s.leads, ...s.events].map((r) => r.id)
  expect(new Set(ids).size).toBe(ids.length)
})
