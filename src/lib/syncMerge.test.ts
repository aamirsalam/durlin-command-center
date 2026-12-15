import { mergeStores, sameData } from './syncMerge'
import { emptyStore } from './storage'
import type { Store, Tender } from '../types'

const t = (id: string, over: Partial<Tender> = {}) => ({ id, updatedAt: '2026-12-10T00:00:00.000Z', title: id, status: 'New', ...over }) as Tender
const store = (tenders: Tender[], deleted: string[] = []): Store => ({ ...emptyStore(), tenders, deleted })
const LATER = '2026-12-11T00:00:00.000Z'
const LATEST = '2026-12-12T00:00:00.000Z'

test('edits to different records on two devices are both kept', () => {
  const base = store([t('a'), t('b')])
  const local = store([t('a', { title: 'laptop', updatedAt: LATER }), t('b')])
  const remote = store([t('a'), t('b', { title: 'phone', updatedAt: LATER })])
  expect(mergeStores(base, local, remote).tenders.map((x) => x.title)).toEqual(['laptop', 'phone'])
})

test('edits to different fields of one record are both kept', () => {
  const base = store([t('a')])
  const local = store([t('a', { notes: 'call them', updatedAt: LATER })])
  const remote = store([t('a', { status: 'Bidding', updatedAt: LATEST })])
  expect(mergeStores(base, local, remote).tenders[0]).toMatchObject({ notes: 'call them', status: 'Bidding' })
})

test('the same field edited twice keeps the later edit', () => {
  const base = store([t('a')])
  const early = store([t('a', { title: 'early', updatedAt: LATER })])
  const late = store([t('a', { title: 'late', updatedAt: LATEST })])
  expect(mergeStores(base, early, late).tenders[0].title).toBe('late')
  expect(mergeStores(base, late, early).tenders[0].title).toBe('late')
})

test('a field cleared on one device stays cleared', () => {
  const base = store([t('a', { notes: 'old' })])
  const local = store([t('a', { notes: undefined, updatedAt: LATER })])
  expect(mergeStores(base, local, base).tenders[0].notes).toBeUndefined()
})

test('records added on either device are both kept', () => {
  expect(mergeStores(store([]), store([t('l')]), store([t('r')])).tenders.map((x) => x.id)).toEqual(['r', 'l'])
})

test('a record deleted on either device stays deleted', () => {
  const base = store([t('a'), t('b')])
  const gone = store([t('b')], ['tenders:id:a'])
  expect(mergeStores(base, gone, base).tenders.map((x) => x.id)).toEqual(['b'])
  expect(mergeStores(base, base, gone).tenders.map((x) => x.id)).toEqual(['b'])
  expect(mergeStores(base, base, gone).deleted).toEqual(['tenders:id:a'])
})

test('clearing everything on one device keeps records the other device edited since', () => {
  const base = store([t('a'), t('b')])
  const remote = store([t('a'), t('b', { title: 'edited', updatedAt: LATER })])
  expect(mergeStores(base, store([]), remote).tenders.map((x) => x.id)).toEqual(['b'])
})

test('without a known common copy nothing is dropped except tombstones', () => {
  const merged = mergeStores(null, store([t('a'), t('x')]), store([t('b')], ['tenders:id:x']))
  expect(merged.tenders.map((x) => x.id)).toEqual(['b', 'a'])
})

test('sameData ignores key order and undefined fields', () => {
  expect(sameData({ a: 1, b: { c: 2, d: undefined } }, { b: { c: 2 }, a: 1 })).toBe(true)
  expect(sameData({ a: [1, 2] }, { a: [2, 1] })).toBe(false)
})
