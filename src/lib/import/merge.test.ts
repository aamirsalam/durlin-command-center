import { mergeImport, matchKeys, companyNames } from './merge'
import { emptyStore } from '../storage'
import type { Store, Tender, EventItem } from '../../types'
import type { Normalized } from './normalize'

const now = new Date('2026-12-10T04:30:00Z')
const NOW = now.toISOString()
const OLD = '2026-12-01T00:00:00.000Z'
const ok = (record: object): Normalized => ({ ok: true, record })

const baseTender = (over: Partial<Tender> = {}): Tender => ({
  id: 't1', createdAt: OLD, updatedAt: OLD, source: 'import',
  title: 'AMS portal', authority: 'KSITM', portal: 'GeM', domain: 'BI Dashboards', estimatedValue: 100,
  deadline: '2026-12-20T11:30:00.000Z', primeContractorMatch: false,
  referenceNo: 'GEM/1', status: 'New', ...over,
})
const incoming = { title: 'AMS portal', authority: 'KSITM', portal: 'GeM', domain: 'BI Dashboards', deadline: '2026-12-20T11:30:00.000Z', referenceNo: 'GEM/1' }
const storeWith = (s: Partial<Store>): Store => ({ ...emptyStore(), ...s })

test('new tender gets defaults and import source', () => {
  const { store, report } = mergeImport(emptyStore(), [{ feed: 'tenders', items: [ok(incoming)] }], now)
  expect(store.tenders[0]).toMatchObject({ source: 'import', status: 'New', createdAt: NOW, updatedAt: NOW, estimatedValue: null, primeContractorMatch: false })
  expect(store.tenders[0].id).toBeTruthy()
  expect(report.tenders.added).toBe(1)
})

test('new record keeps exported id, timestamps and source', () => {
  const { store } = mergeImport(emptyStore(), [{ feed: 'tenders', items: [ok({ ...incoming, id: 'x9', createdAt: OLD, updatedAt: OLD, source: 'manual' })] }], now)
  expect(store.tenders[0]).toMatchObject({ id: 'x9', createdAt: OLD, updatedAt: OLD, source: 'manual' })
})

test('match keeps user-owned status and notes, updates research fields', () => {
  const s = storeWith({ tenders: [baseTender({ status: 'Bidding', notes: 'call Ravi' })] })
  const { store, report } = mergeImport(s, [{ feed: 'tenders', items: [ok({ ...incoming, status: 'New', notes: 'x', estimatedValue: 500 })] }], now)
  expect(store.tenders).toHaveLength(1)
  expect(store.tenders[0]).toMatchObject({ status: 'Bidding', notes: 'call Ravi', estimatedValue: 500, updatedAt: NOW })
  expect(report.tenders.updated).toBe(1)
})

test('user-owned field still at default takes the incoming value', () => {
  const s = storeWith({ tenders: [baseTender()] })
  const { store } = mergeImport(s, [{ feed: 'tenders', items: [ok({ ...incoming, notes: 'from script', status: 'Bidding' })] }], now)
  expect(store.tenders[0]).toMatchObject({ notes: 'from script', status: 'Bidding' })
})

test('missing incoming field keeps the stored value', () => {
  const s = storeWith({ tenders: [baseTender({ primeContractors: 'Keltron' })] })
  const { store } = mergeImport(s, [{ feed: 'tenders', items: [ok(incoming)] }], now)
  expect(store.tenders[0].primeContractors).toBe('Keltron')
})

test('title + authority match ignores case and spacing when no reference', () => {
  const s = storeWith({ tenders: [baseTender({ referenceNo: undefined })] })
  const { referenceNo: _r, ...noRef } = incoming
  const { store } = mergeImport(s, [{ feed: 'tenders', items: [ok({ ...noRef, title: '  ams   PORTAL ', authority: 'ksitm' })] }], now)
  expect(store.tenders).toHaveLength(1)
})

test('identical research fields count as unchanged and keep updatedAt', () => {
  const s = storeWith({ tenders: [baseTender()] })
  const { store, report } = mergeImport(s, [{ feed: 'tenders', items: [ok({ ...incoming, estimatedValue: 100 })] }], now)
  expect(report.tenders.unchanged).toBe(1)
  expect(store.tenders[0].updatedAt).toBe(OLD)
})

const baseEvent = (over: Partial<EventItem> = {}): EventItem => ({
  id: 'e1', createdAt: OLD, updatedAt: OLD, source: 'import', name: 'KSUM Mixer', date: '2026-12-14T18:30:00.000Z',
  location: 'Kochi', targetAudience: 'Founders', checklist: [], attending: false, ...over,
})

test('matched event keeps its stored checklist', () => {
  const stored = [{ id: 'a', text: 'A', done: true }, { id: 'c', text: 'Custom', done: false }]
  const s = storeWith({ events: [baseEvent({ checklist: stored })] })
  const { store } = mergeImport(s, [{ feed: 'events', items: [ok({ name: 'KSUM Mixer', date: '2026-12-15T02:00:00.000Z', location: 'Kochi', targetAudience: 'Founders', checklist: [{ id: 'z', text: 'A', done: false }, { id: 'y', text: 'B', done: false }] })] }], now)
  expect(store.events).toHaveLength(1)
  expect(store.events[0].checklist).toEqual(stored)
})

test('new event without checklist gets the default checklist', () => {
  const { store } = mergeImport(emptyStore(), [{ feed: 'events', items: [ok({ name: 'N', date: '2026-12-20T00:00:00.000Z', location: 'L', targetAudience: 'T' })] }], now)
  expect(store.events[0].checklist).toHaveLength(5)
  expect(store.events[0].checklist.every((c) => !c.done)).toBe(true)
})

test('deleted records stay deleted', () => {
  const s = storeWith({ deleted: ['tenders:ref:gem/1'] })
  const { store, report } = mergeImport(s, [{ feed: 'tenders', items: [ok({ ...incoming, referenceNo: 'GEM/1' })] }], now)
  expect(store.tenders).toHaveLength(0)
  expect(report.tenders.skippedDeleted).toBe(1)
})

test('same record repeated within and across batches is stored once', () => {
  const lead = { company: 'Pooram Jewellers', city: 'Thrissur', signalType: 'Other', priorityScore: 50 }
  const { store, report } = mergeImport(emptyStore(), [
    { feed: 'leads', items: [ok(lead), ok({ ...lead, company: 'pooram  jewellers' })] },
    { feed: 'leads', items: [ok(lead)] },
  ], now)
  expect(store.leads).toHaveLength(1)
  expect(report.leads.added).toBe(1)
})

test('invalid items are reported with row and reason', () => {
  const { report } = mergeImport(emptyStore(), [{ feed: 'tenders', items: [{ ok: false, row: 3, reason: 'authority is required' }] }], now)
  expect(report.tenders.invalid).toEqual([{ row: 3, reason: 'authority is required' }])
})

test('input store is not mutated', () => {
  const s = storeWith({ tenders: [baseTender()] })
  const snapshot = JSON.stringify(s)
  mergeImport(s, [{ feed: 'tenders', items: [ok({ ...incoming, estimatedValue: 9 })] }], now)
  expect(JSON.stringify(s)).toBe(snapshot)
})

test('matchKeys', () => {
  expect(matchKeys('tenders', baseTender())).toEqual(['tenders:id:t1', 'tenders:ref:gem/1', 'tenders:ta:ams portal|ksitm'])
  expect(matchKeys('events', baseEvent())).toEqual(['events:id:e1', 'events:nd:ksum mixer|2026-12-15'])
})

describe('look-alikes from the daily search', () => {
  const add = (feed: 'tenders' | 'events', ...records: object[]) => {
    let store = emptyStore()
    for (const r of records) store = mergeImport(store, [{ feed, items: [ok({ source: 'auto', ...r })] }], now).store
    return store[feed] as unknown as Record<string, unknown>[]
  }
  const hll = {
    title: 'Hiring of Consultants - Milestone/Deliverable Based - Implementation of an Integrated Cloud-Based Project Management Software with Licenses, Customization and Post-Implementation Support',
    authority: 'HLL Lifecare Limited (Thiruvananthapuram)', deadline: '2026-12-21T10:30:00.000Z', url: 'https://a.example/1', referenceNo: 'GEM/2026/B/8384310',
  }
  const hllCopy = {
    title: 'Implementation of an Integrated Cloud-Based Project Management Software with licenses, customization and post-implementation support',
    authority: 'HLL Lifecare Limited, Thiruvananthapuram', deadline: '2026-12-21T11:30:00.000Z', url: 'https://b.example/2',
  }
  const tour = { name: 'Kerala Startup Mission Innovation Tour (Trivandrum edition)', date: '2026-12-18', url: 'https://e.example/tour' }

  test('the same tender from another website is not added, and keeps its first title', () => {
    expect(add('tenders', hll, hllCopy)).toMatchObject([{ title: hll.title, referenceNo: hll.referenceNo }])
  })
  test('a later copy fills in the missing bid number', () => {
    expect(add('tenders', hllCopy, hll)).toMatchObject([{ title: hllCopy.title, url: hllCopy.url, referenceNo: hll.referenceNo }])
  })
  test('different bid numbers are different tenders', () => {
    expect(add('tenders', hll, { ...hllCopy, referenceNo: 'GEM/2026/B/1' })).toHaveLength(2)
  })
  test('another buyer, closing day or subject is a different tender', () => {
    expect(add('tenders', hll, { ...hllCopy, authority: 'Kerala Water Authority' })).toHaveLength(2)
    expect(add('tenders', hll, { ...hllCopy, deadline: '2026-12-28T11:30:00.000Z' })).toHaveLength(2)
    expect(add('tenders', hll, { ...hllCopy, title: 'Annual maintenance of hospital website' })).toHaveLength(2)
  })
  test('when two tenders fit, the copy is added rather than guessed', () => {
    expect(add('tenders', hll, { ...hll, title: `${hll.title} (Phase 2)`, referenceNo: 'GEM/2026/B/2', url: 'https://a.example/3' }, hllCopy)).toHaveLength(3)
  })
  test('the same event with a reworded name and a nearby date is not added', () => {
    expect(add('events', tour, { ...tour, name: 'Kerala Startup Mission Innovation Tour 2026, Trivandrum session', date: '2026-12-19' })).toMatchObject([{ name: tour.name, date: tour.date }])
  })
  test('different events on one listing page, and next year\'s edition, are added', () => {
    expect(add('events', tour, { ...tour, name: 'Founders Huddle Kochi' })).toHaveLength(2)
    expect(add('events', tour, { ...tour, date: '2027-12-18' })).toHaveLength(2)
  })
  test('your own imports are only matched exactly', () => {
    expect(add('tenders', hll, { ...hllCopy, source: 'import' })).toHaveLength(2)
  })
})

describe('leads under another name', () => {
  const lead = (company: string, city = 'Trivandrum', id = 'l1') => ({
    id, createdAt: OLD, updatedAt: OLD, source: 'auto' as const, company, city: city as 'Trivandrum',
    signalType: 'Other' as const, priorityScore: 5, outreachStatus: 'Contacted' as const,
  })
  const found = (company: string, city = 'Other') => ok({ company, city, signalType: 'Other', priorityScore: 7, contactName: 'Asha', source: 'auto' })

  test('companyNames drops legal suffixes and reads a one-word short name in brackets', () => {
    expect(companyNames('Cezen Technologies Pvt Ltd')).toEqual(['cezen technologies'])
    expect(companyNames('Gaude Business and Infrastructure Solutions (P) Ltd')).toEqual(['gaude business and infrastructure solutions'])
    expect(companyNames('Value Point Systems Private Limited')).toEqual(['value point systems'])
    expect(companyNames('Saints & Masters')).toEqual(['saints and masters'])
    expect(companyNames('Kerala State Electronics Development Corporation Ltd (Keltron)')).toEqual(['kerala state electronics development corporation', 'keltron'])
    expect(companyNames('Keltron (IT Business Group)')).toEqual(['keltron'])
  })

  test('the same company with a new suffix and city fills gaps instead of adding a copy', () => {
    const s = storeWith({ leads: [lead('Cezen Technologies')] })
    const { store, report } = mergeImport(s, [{ feed: 'leads', items: [found('Cezen Technologies Pvt Ltd')] }], now)
    expect(store.leads).toHaveLength(1)
    expect(store.leads[0]).toMatchObject({ company: 'Cezen Technologies', city: 'Trivandrum', priorityScore: 5, contactName: 'Asha', outreachStatus: 'Contacted' })
    expect(report.leads.updated).toBe(1)
  })

  test('a short name in brackets matches the company it stands for', () => {
    const s = storeWith({ leads: [lead('Keltron (IT Business Group)')] })
    const { store } = mergeImport(s, [{ feed: 'leads', items: [found('Kerala State Electronics Development Corporation Ltd (Keltron)', 'Trivandrum')] }], now)
    expect(store.leads).toHaveLength(1)
  })

  test('a lead deleted before name keys existed stays deleted under another suffix', () => {
    const s = storeWith({ deleted: ['leads:id:inbox-102', 'leads:cc:value point systems private limited|other'] })
    const { store, report } = mergeImport(s, [{ feed: 'leads', items: [found('Value Point Systems', 'Kochi')] }], now)
    expect(store.leads).toHaveLength(0)
    expect(report.leads.skippedDeleted).toBe(1)
  })

  test('different companies are still added', () => {
    const s = storeWith({ leads: [lead('Cezen Technologies')] })
    const { store } = mergeImport(s, [{ feed: 'leads', items: [found('Zoondia Software (P) Ltd')] }], now)
    expect(store.leads).toHaveLength(2)
  })

  test('matchKeys gives a lead its company names', () => {
    expect(matchKeys('leads', { company: 'Gruppozenit India (P) Ltd', city: 'Trivandrum' })).toEqual(['leads:cc:gruppozenit india (p) ltd|trivandrum', 'leads:co:gruppozenit india'])
  })
})
