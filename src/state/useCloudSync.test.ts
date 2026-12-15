import { useReducer } from 'react'
import { renderHook, waitFor, act } from '@testing-library/react'
import { storeReducer, type Action } from './store'
import { emptyStore, saveStore } from '../lib/storage'
import type { Store, Tender } from '../types'

type Row = { id: number; feed: string; item: Record<string, unknown> }
const cloud = vi.hoisted(() => ({
  row: null as { store: Store; version: string } | null,
  pushes: 0,
  failPush: false,
  failInbox: false,
  inbox: [] as Row[],
  used: [] as number[][],
  session: { user: { id: 'u1', email: 'me@example.com' } } as { user: { id: string; email: string } } | null,
  onAuth: (() => {}) as (event: string, session: unknown) => void,
}))
let clock = 0
const setCloud = (store: Store) => void (cloud.row = { store, version: `v${++clock}` })

vi.mock('../lib/cloud', () => ({
  UNSYNCED_KEY: 'durlin-cc:unsynced',
  BASE_KEY: 'durlin-cc:base',
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: cloud.session } }),
      onAuthStateChange: (cb: typeof cloud.onAuth) => {
        cloud.onAuth = cb
        return { data: { subscription: { unsubscribe() {} } } }
      },
      signOut: async () => {
        cloud.session = null
        cloud.onAuth('SIGNED_OUT', null)
        return { error: null }
      },
    },
  },
  fetchCloud: async () => cloud.row && structuredClone(cloud.row),
  pushCloud: async (_id: string, s: Store, version: string | null) => {
    if (cloud.failPush) throw new Error('offline')
    if ((cloud.row?.version ?? null) !== version) return null
    cloud.pushes++
    setCloud(JSON.parse(JSON.stringify(s)))
    return cloud.row!.version
  },
  fetchInbox: async () => {
    if (cloud.failInbox) throw new Error('inbox down')
    return cloud.inbox
  },
  markInboxUsed: async (ids: number[]) => {
    cloud.used.push(ids)
    cloud.inbox = cloud.inbox.filter((r) => !ids.includes(r.id))
  },
}))

const { useCloudSync } = await import('./useCloudSync')
const t = (id: string, over: Partial<Tender> = {}) => ({ id, updatedAt: '2026-12-10T00:00:00.000Z', title: id, authority: 'A', ...over }) as Tender
const withTenders = (...tenders: Tender[]): Store => ({ ...emptyStore(), tenders })
const titles = (s?: Store) => s?.tenders.map((x) => x.title)

/** Mirrors useStore: a reducer that saves to localStorage before the sync effects run. */
function setup(initial: Store) {
  return renderHook(() => {
    const [store, dispatch] = useReducer((s: Store, a: Action) => storeReducer(s, a, new Date()), initial)
    saveStore(localStorage, store)
    return { sync: useCloudSync(store, dispatch), store, dispatch }
  })
}
const synced = (hook: ReturnType<typeof setup>) => waitFor(() => expect(hook.result.current.sync.status).toBe('synced'), { timeout: 3000 })
const pause = () => act(() => new Promise((r) => setTimeout(r, 1000)))
const focusTab = () => act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
const edit = (id: string, patch: Partial<Tender>): Action => ({ type: 'update', feed: 'tenders', id, patch })
const event = (id: number): Row => ({ id, feed: 'events', item: { name: 'Huddle Global', date: '2027-01-20', location: 'Trivandrum', targetAudience: 'Startups' } })

beforeEach(() => {
  Object.assign(cloud, { row: null, pushes: 0, failPush: false, failInbox: false, inbox: [], used: [], session: { user: { id: 'u1', email: 'me@example.com' } } })
  localStorage.clear()
})

test("first sign-in uploads this browser's data when the cloud is empty", async () => {
  const hook = setup(withTenders(t('local')))
  await synced(hook)
  expect(titles(cloud.row!.store)).toEqual(['local'])
})

test('the cloud copy replaces local data on first sign-in', async () => {
  setCloud(withTenders(t('cloud')))
  const hook = setup(withTenders(t('local')))
  await synced(hook)
  await pause()
  expect(titles(hook.result.current.store)).toEqual(['cloud'])
  expect(cloud.pushes).toBe(0)
})

test('changes the cloud never got are merged with it, not swapped for it', async () => {
  setCloud(withTenders(t('phone')))
  localStorage.setItem('durlin-cc:unsynced', '1')
  const hook = setup(withTenders(t('offline')))
  await synced(hook)
  expect(titles(cloud.row!.store)).toEqual(['phone', 'offline'])
  expect(localStorage.getItem('durlin-cc:unsynced')).toBeNull()
})

test('a change after loading is saved once edits pause', async () => {
  setCloud(withTenders(t('a')))
  const hook = setup(emptyStore())
  await synced(hook)
  act(() => hook.result.current.dispatch(edit('a', { title: 'b' })))
  expect(hook.result.current.sync.status).toBe('saving')
  expect(localStorage.getItem('durlin-cc:unsynced')).toBe('1')
  await synced(hook)
  expect(titles(cloud.row!.store)).toEqual(['b'])
  expect(cloud.pushes).toBe(1)
})

test('a stale tab that gains focus takes the phone edit instead of overwriting it', async () => {
  setCloud(withTenders(t('a')))
  const hook = setup(emptyStore())
  await synced(hook)
  setCloud(withTenders(t('a', { title: 'phone edit', updatedAt: '2026-12-11T00:00:00.000Z' })))
  cloud.inbox = [event(7)]
  await focusTab()
  await pause()
  await synced(hook)
  expect(titles(cloud.row!.store)).toEqual(['phone edit'])
  expect(cloud.row!.store.events).toHaveLength(1)
})

test('saving over a newer cloud copy merges both edits', async () => {
  setCloud(withTenders(t('a'), t('b')))
  const hook = setup(emptyStore())
  await synced(hook)
  setCloud(withTenders(t('a', { title: 'phone edit', updatedAt: '2026-12-11T00:00:00.000Z' }), t('b')))
  act(() => hook.result.current.dispatch(edit('b', { title: 'laptop edit' })))
  await synced(hook)
  expect(titles(cloud.row!.store)).toEqual(['phone edit', 'laptop edit'])
  expect(titles(hook.result.current.store)).toEqual(['phone edit', 'laptop edit'])
})

test('a failed save is kept, and merged with later phone edits after a reload', async () => {
  setCloud(withTenders(t('a'), t('b')))
  const first = setup(emptyStore())
  await synced(first)
  cloud.failPush = true
  act(() => first.result.current.dispatch(edit('a', { title: 'laptop edit' })))
  await waitFor(() => expect(first.result.current.sync.status).toBe('error'), { timeout: 3000 })
  const saved = first.result.current.store
  first.unmount()
  cloud.failPush = false
  setCloud(withTenders(t('a'), t('b', { title: 'phone edit', updatedAt: '2026-12-11T00:00:00.000Z' }), t('c')))
  await synced(setup(saved))
  expect(titles(cloud.row!.store)).toEqual(['laptop edit', 'phone edit', 'c'])
})

test('inbox items are cleared only after a save that includes them', async () => {
  setCloud(emptyStore())
  cloud.inbox = [event(7)]
  cloud.failPush = true
  const hook = setup(emptyStore())
  await waitFor(() => expect(hook.result.current.sync.found).toBe(1))
  await waitFor(() => expect(hook.result.current.sync.status).toBe('error'), { timeout: 3000 })
  expect(cloud.used).toEqual([])
  cloud.failPush = false
  await focusTab()
  await waitFor(() => expect(cloud.used).toEqual([[7]]), { timeout: 3000 })
  expect(cloud.row!.store.events).toMatchObject([{ name: 'Huddle Global', source: 'auto' }])
  expect(hook.result.current.store.events).toHaveLength(1)
})

test('unreadable inbox items stay there until discarded', async () => {
  setCloud(emptyStore())
  cloud.inbox = [{ id: 3, feed: 'tenders', item: { title: 'Half a tender' } }]
  const hook = setup(emptyStore())
  await waitFor(() => expect(hook.result.current.sync.unread).toMatchObject([{ id: 3, label: 'Half a tender' }]))
  expect(cloud.inbox).toHaveLength(1)
  await act(() => hook.result.current.sync.discardUnread())
  expect(cloud.inbox).toEqual([])
  expect(hook.result.current.sync.unread).toEqual([])
})

test('a failed inbox check is reported', async () => {
  setCloud(emptyStore())
  cloud.failInbox = true
  const hook = setup(emptyStore())
  await waitFor(() => expect(hook.result.current.sync.inboxError).toBe(true))
  expect(hook.result.current.sync.status).toBe('synced')
})

test('signing out empties this browser and leaves the cloud copy alone', async () => {
  setCloud(withTenders(t('a')))
  const hook = setup(emptyStore())
  await synced(hook)
  await act(() => hook.result.current.sync.signOut())
  await pause()
  expect(hook.result.current.store).toEqual(emptyStore())
  expect(localStorage.getItem('durlin-cc:base')).toBeNull()
  expect(titles(cloud.row!.store)).toEqual(['a'])
})

test('signing out is refused while changes cannot be saved', async () => {
  setCloud(withTenders(t('a')))
  const hook = setup(emptyStore())
  await synced(hook)
  cloud.failPush = true
  act(() => hook.result.current.dispatch(edit('a', { title: 'unsaved' })))
  await act(() => hook.result.current.sync.signOut())
  expect(cloud.session).not.toBeNull()
  expect(titles(hook.result.current.store)).toEqual(['unsaved'])
  expect(hook.result.current.sync.error).toMatch(/still signed in/)
})

test("data left by another account is never uploaded to a new user's", async () => {
  localStorage.setItem('durlin-cc:base', JSON.stringify({ userId: 'someone-else', version: 'v0', store: withTenders(t('theirs')) }))
  const hook = setup(withTenders(t('theirs')))
  await synced(hook)
  await pause()
  expect(hook.result.current.store.tenders).toEqual([])
  expect(cloud.row).toBeNull()
})

test('signing out in another tab of this browser never empties the cloud at the next sign-in', async () => {
  setCloud(withTenders(t('a')))
  const tab = setup(emptyStore())
  await synced(tab)
  // The other tab's emptied copy reaches this tab before the sign-out does.
  act(() => tab.result.current.dispatch({ type: 'replace', store: emptyStore() }))
  act(() => cloud.onAuth('SIGNED_OUT', null))
  await waitFor(() => expect(tab.result.current.sync.status).toBe('signed-out'))
  tab.unmount()
  const next = setup(emptyStore())
  await synced(next)
  await pause()
  expect(titles(cloud.row!.store)).toEqual(['a'])
  expect(titles(next.result.current.store)).toEqual(['a'])
})
