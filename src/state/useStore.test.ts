import { StrictMode } from 'react'
import { renderHook, act } from '@testing-library/react'
import { useStore } from './useStore'
import { STORAGE_KEY } from '../lib/storage'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('reports saveError when the browser refuses to store data, keeping state in memory', () => {
  const { result } = renderHook(() => useStore())
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
  act(() => result.current.clearAll())
  expect(result.current.saveError).toBe(true)
  expect(result.current.store.tenders).toEqual([])
})

test('does not overwrite a corrupt saved value on load', () => {
  localStorage.setItem(STORAGE_KEY, '{broken')
  const { result } = renderHook(() => useStore())
  expect(result.current.warning).toBeTruthy()
  expect(localStorage.getItem(STORAGE_KEY)).toBe('{broken')
})

test('StrictMode: corrupt value survives load until the user changes something (I-2)', () => {
  localStorage.setItem(STORAGE_KEY, '{broken')
  const { result } = renderHook(() => useStore(), { wrapper: StrictMode })
  expect(localStorage.getItem(STORAGE_KEY)).toBe('{broken')
  act(() => result.current.clearAll())
  expect(localStorage.getItem(STORAGE_KEY)).not.toBe('{broken')
})

test('blocked storage: app still loads and reports the save problem (I-3)', () => {
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError') })
  const { result } = renderHook(() => useStore())
  expect(result.current.store.tenders.length).toBe(14)
  expect(result.current.warning).toMatch(/blocking site storage/i)
  expect(result.current.saveError).toBe(true)
})

test('picks up changes saved by another tab instead of overwriting them later', () => {
  const { result } = renderHook(() => useStore())
  const other = { version: 1, tenders: [], leads: [], events: [], deleted: ['tenders:ref:x'] }
  act(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(other))
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: JSON.stringify(other) }))
  })
  expect(result.current.store).toEqual(other)
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual(other)
})

test('ignores unreadable data from another tab', () => {
  const { result } = renderHook(() => useStore())
  const before = result.current.store
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: '{broken' })) })
  expect(result.current.store).toBe(before)
})
