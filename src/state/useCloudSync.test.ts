import { useCallback, useState } from 'react'
import { renderHook, waitFor, act } from '@testing-library/react'
import { storeReducer, type Action } from './store'
import { emptyStore } from '../lib/storage'
import type { Store } from '../types'

const cloud = vi.hoisted(() => ({ row: null as Store | null, pushed: [] as Store[], inbox: [] as { id: number; feed: string; item: Record<string, unknown> }[], used: [] as number[][] }))

vi.mock('../lib/cloud', () => ({
  UNSYNCED_KEY: 'durlin-cc:unsynced',
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'me@example.com' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  },
  fetchCloud: async () => cloud.row,
  pushCloud: async (_id: string, s: Store) => void cloud.pushed.push(s),
  fetchInbox: async () => cloud.inbox,
  markInboxUsed: async (ids: number[]) => {
    cloud.used.push(ids)
    cloud.inbox = cloud.inbox.filter((r) => !ids.includes(r.id))
  },
}))

const { useCloudSync } = await import('./useCloudSync')
const withTender = (title: string): Store => ({ ...emptyStore(), tenders: [{ title } as Store['tenders'][number]] })

/** Mirrors useStore: a stable dispatch whose 'replace' swaps the store. */
function setup(initial: Store) {
  const replaced: Store[] = []
  const hook = renderHook(() => {
    const [store, setStore] = useState(initial)
    const dispatch = useCallback((a: Action) => {
      if (a.type === 'replace') replaced.push(a.store)
      setStore((s) => storeReducer(s, a, new Date()))
    }, [])
    return { sync: useCloudSync(store, dispatch), setStore }
  })
  return { ...hook, replaced }
}

beforeEach(() => {
  cloud.row = null
  cloud.pushed = []
  cloud.inbox = []
  cloud.used = []
  localStorage.clear()
})

test('first sign-in uploads this browser’s data when the cloud is empty', async () => {
  const local = withTender('local')
  const { result } = setup(local)
  await waitFor(() => expect(result.current.sync.status).toBe('synced'))
  expect(cloud.pushed).toEqual([local])
})

test('the cloud copy replaces local data on sign-in', async () => {
  cloud.row = withTender('cloud')
  const { result, replaced } = setup(withTender('local'))
  await waitFor(() => expect(result.current.sync.status).toBe('synced'))
  await act(() => new Promise((r) => setTimeout(r, 900)))
  expect(replaced).toEqual([cloud.row])
  expect(cloud.pushed).toEqual([])
})

test('local changes the cloud never got are uploaded instead of overwritten', async () => {
  cloud.row = withTender('cloud')
  localStorage.setItem('durlin-cc:unsynced', '1')
  const local = withTender('offline edit')
  const { result, replaced } = setup(local)
  await waitFor(() => expect(result.current.sync.status).toBe('synced'))
  expect(replaced).toEqual([])
  expect(cloud.pushed).toEqual([local])
})

test('a change after loading is pushed once edits pause', async () => {
  const { result } = setup(withTender('a'))
  await waitFor(() => expect(result.current.sync.status).toBe('synced'))
  const next = withTender('b')
  act(() => result.current.setStore(next))
  expect(result.current.sync.status).toBe('saving')
  expect(localStorage.getItem('durlin-cc:unsynced')).toBe('1')
  await act(() => new Promise((r) => setTimeout(r, 900)))
  expect(cloud.pushed.at(-1)).toEqual(next)
  expect(cloud.pushed).toHaveLength(2)
  expect(result.current.sync.status).toBe('synced')
  expect(localStorage.getItem('durlin-cc:unsynced')).toBeNull()
})

test('items the daily search found are added after sign-in, saved, and cleared from the inbox', async () => {
  cloud.row = withTender('cloud')
  cloud.inbox = [{ id: 7, feed: 'events', item: { name: 'Huddle Global', date: '2027-01-20', location: 'Trivandrum', targetAudience: 'Startups' } }]
  const { result } = setup(withTender('local'))
  await waitFor(() => expect(result.current.sync.found).toBe(1))
  await act(() => new Promise((r) => setTimeout(r, 900)))
  expect(cloud.used).toEqual([[7]])
  expect(cloud.pushed.at(-1)?.events).toMatchObject([{ name: 'Huddle Global', source: 'auto' }])
  expect(result.current.sync.status).toBe('synced')
})
