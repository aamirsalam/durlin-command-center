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
