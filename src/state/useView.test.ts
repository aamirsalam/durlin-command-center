import { act, renderHook } from '@testing-library/react'
import { parseView, useView, viewQuery } from './useView'

afterEach(() => window.history.replaceState(null, '', '/'))

test('the view survives a round trip through the address bar', () => {
  const q = '?tab=leads&show=meetings&city=Kochi&city=Thrissur&signal=ERP+Migration+%28Tally%2FOdoo%29'
  expect(viewQuery(parseView(q), '')).toBe(q)
})

test('unknown values are ignored', () => {
  expect(parseView('?tab=nope&show=constructor&portal=Mars')).toMatchObject({ tab: 'tenders', preset: undefined, tenders: { portals: [] } })
})

test('loading does not touch the address, and changes keep parameters that are not ours', () => {
  window.history.replaceState(null, '', '/?code=abc')
  const { result } = renderHook(() => useView())
  expect(window.location.search).toBe('?code=abc')
  act(() => result.current.go({ tab: 'events' }))
  expect(window.location.search).toBe('?code=abc&tab=events')
})

test('a KPI card clears filters on its tab; switching tabs keeps them', () => {
  window.history.replaceState(null, '', '/?portal=GeM')
  const { result } = renderHook(() => useView())
  act(() => result.current.go({ tab: 'leads' }))
  expect(result.current.view.tenders.portals).toEqual(['GeM'])
  act(() => result.current.go({ tab: 'tenders', preset: 'active' }))
  expect(result.current.view.tenders.portals).toEqual([])
})
