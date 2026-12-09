import { mergeImport, matchKeys } from './merge'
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
  deadline: '2026-12-20T11:30:00.000Z', dpiitExemption: false, primeContractorMatch: false,
  referenceNo: 'GEM/1', status: 'New', ...over,
})
const incoming = { title: 'AMS portal', authority: 'KSITM', portal: 'GeM', domain: 'BI Dashboards', deadline: '2026-12-20T11:30:00.000Z', referenceNo: 'GEM/1' }
const storeWith = (s: Partial<Store>): Store => ({ ...emptyStore(), ...s })

test('new tender gets defaults and import source', () => {
  const { store, report } = mergeImport(emptyStore(), [{ feed: 'tenders', items: [ok(incoming)] }], now)
  expect(store.tenders[0]).toMatchObject({ source: 'import', status: 'New', createdAt: NOW, updatedAt: NOW, estimatedValue: null, dpiitExemption: false, primeContractorMatch: false })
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
