import { loadStore, saveStore, emptyStore, STORAGE_KEY } from './storage'
import { fakeStorage } from '../test/fakeStorage'

const now = new Date('2026-12-10T04:30:00Z')

test('first run starts empty', () => {
  const { store, warning } = loadStore(fakeStorage(), now)
  expect(store).toEqual(emptyStore())
  expect(warning).toBeUndefined()
})

test('sample records left in a saved store are dropped on load', () => {
  const rec = { id: 'a', createdAt: '', updatedAt: '', title: 'T', authority: 'A' }
  const saved = { version: 1, tenders: [{ ...rec, source: 'sample' }, { ...rec, id: 'b', source: 'auto' }], leads: [{ id: 'l', source: 'sample' }], events: [], deleted: [] }
  const { store } = loadStore(fakeStorage({ [STORAGE_KEY]: JSON.stringify(saved) }), now)
  expect(store.tenders.map((t) => t.id)).toEqual(['b'])
  expect(store.leads).toEqual([])
})

test('loads a saved store', () => {
  const saved = { version: 1, tenders: [], leads: [], events: [], deleted: ['x'] }
  const { store } = loadStore(fakeStorage({ [STORAGE_KEY]: JSON.stringify(saved) }), now)
  expect(store).toEqual(saved)
})

test('corrupt value: empty store, warning, raw backed up, original untouched', () => {
  const s = fakeStorage({ [STORAGE_KEY]: '{not json' })
  const { store, warning } = loadStore(s, now)
  expect(store).toEqual(emptyStore())
  expect(warning).toBeTruthy()
  const backupKey = Array.from({ length: s.length }, (_, i) => s.key(i)!).find((k) => k.startsWith(`${STORAGE_KEY}:corrupt-`))
  expect(backupKey).toBeDefined()
  expect(s.getItem(backupKey!)).toBe('{not json')
  expect(s.getItem(STORAGE_KEY)).toBe('{not json')
})

test('wrong shape counts as corrupt', () => {
  const { warning } = loadStore(fakeStorage({ [STORAGE_KEY]: '{"version":1}' }), now)
  expect(warning).toBeTruthy()
})

test('saveStore reports failure instead of throwing', () => {
  expect(saveStore(fakeStorage({}, { failWrites: true }), emptyStore())).toBe(false)
  const s = fakeStorage()
  expect(saveStore(s, emptyStore())).toBe(true)
  expect(JSON.parse(s.getItem(STORAGE_KEY)!)).toEqual(emptyStore())
})

test('failed backup of a corrupt value does not claim it was kept (I-2)', () => {
  const s = fakeStorage({ [STORAGE_KEY]: '{not json' }, { failWrites: true })
  const { warning } = loadStore(s, now)
  expect(warning).toBeTruthy()
  expect(warning).not.toMatch(/was kept/)
  expect(s.getItem(STORAGE_KEY)).toBe('{not json')
})

test('storage that throws on read starts empty with a warning (I-3)', () => {
  const s = fakeStorage()
  s.getItem = () => { throw new DOMException('blocked', 'SecurityError') }
  const { store, warning } = loadStore(s, now)
  expect(store).toEqual(emptyStore())
  expect(warning).not.toMatch(/sample/i)
  expect(warning).toMatch(/blocking site storage/i)
})
