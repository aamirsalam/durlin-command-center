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

test('removeSample drops sample records and keeps the rest', () => {
  const sample = { ...tender, id: 's1', source: 'sample' } as Tender
  const auto = { ...tender, id: 'a1', source: 'auto' } as Tender
  const start: Store = { ...emptyStore(), tenders: [sample, tender, auto], deleted: ['x'] }
  const s = storeReducer(start, { type: 'removeSample' }, now)
  expect(s.tenders.map((t) => t.id)).toEqual(['t1', 'a1'])
  expect(s.deleted).toEqual(['x'])
})

test('clear empties the lists but remembers what you deleted', () => {
  expect(storeReducer({ ...withTender, deleted: ['tenders:ref:x'] }, { type: 'clear' }, now)).toEqual({ ...emptyStore(), deleted: ['tenders:ref:x'] })
})

test('reset brings the sample back and forgets only its own deletions', () => {
  const s = storeReducer({ ...emptyStore(), deleted: ['tenders:ref:x', 'tenders:id:t1'] }, { type: 'reset', sample: withTender }, now)
  expect(s.tenders).toEqual([tender])
  expect(s.deleted).toEqual(['tenders:ref:x'])
})
