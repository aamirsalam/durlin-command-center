import { storeReducer } from './store'
import { emptyStore } from '../lib/storage'
import type { Tender, Store } from '../types'

const now = new Date('2026-12-10T04:30:00Z')
const tender = { id: 't1', createdAt: 'x', updatedAt: 'x', source: 'manual', title: 'T', authority: 'A', portal: 'GeM', domain: 'BI Dashboards', estimatedValue: null, deadline: '2026-12-20T00:00:00.000Z', dpiitExemption: false, primeContractorMatch: false, referenceNo: 'GEM/1', status: 'New' } as Tender
const withTender: Store = { ...emptyStore(), tenders: [tender] }

test('add appends a record', () => {
  expect(storeReducer(emptyStore(), { type: 'add', feed: 'tenders', record: tender }, now).tenders).toEqual([tender])
})

test('update merges the patch and bumps updatedAt', () => {
  const s = storeReducer(withTender, { type: 'update', feed: 'tenders', id: 't1', patch: { status: 'Bidding' } }, now)
  expect(s.tenders[0]).toMatchObject({ status: 'Bidding', updatedAt: now.toISOString(), title: 'T' })
})

test('remove deletes the record and remembers its match keys', () => {
  const s = storeReducer(withTender, { type: 'remove', feed: 'tenders', id: 't1' }, now)
  expect(s.tenders).toEqual([])
  expect(s.deleted).toEqual(expect.arrayContaining(['tenders:id:t1', 'tenders:ref:gem/1', 'tenders:ta:t|a']))
  const again = storeReducer({ ...s, tenders: [tender] }, { type: 'remove', feed: 'tenders', id: 't1' }, now)
  expect(new Set(again.deleted).size).toBe(again.deleted.length)
})

test('replace swaps the whole store', () => {
  expect(storeReducer(withTender, { type: 'replace', store: emptyStore() }, now)).toEqual(emptyStore())
})

test('sample records never get in: not from another device, a sync or an import', () => {
  const sample = { ...tender, id: 's1', source: 'sample' } as Tender
  const auto = { ...tender, id: 'a1', source: 'auto' } as Tender
  const remote: Store = { ...emptyStore(), tenders: [sample, tender, auto], deleted: ['x'] }
  const replaced = storeReducer(emptyStore(), { type: 'replace', store: remote }, now)
  expect(replaced.tenders.map((t) => t.id)).toEqual(['t1', 'a1'])
  expect(replaced.deleted).toEqual(['x'])
  expect(storeReducer(emptyStore(), { type: 'sync', base: null, remote }, now).tenders.map((t) => t.id)).toEqual(['t1', 'a1'])
  expect(storeReducer(emptyStore(), { type: 'add', feed: 'tenders', record: sample }, now).tenders).toEqual([])
})

test('a store without sample records is returned unchanged', () => {
  expect(storeReducer(withTender, { type: 'replace', store: withTender }, now)).toBe(withTender)
})

test('clear empties the lists but remembers what you deleted', () => {
  expect(storeReducer({ ...withTender, deleted: ['tenders:ref:x'] }, { type: 'clear' }, now)).toEqual({ ...emptyStore(), deleted: ['tenders:ref:x'] })
})
