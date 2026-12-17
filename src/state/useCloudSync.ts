import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Store } from '../types'
import type { Action } from './store'
import { supabase, fetchCloud, pushCloud, fetchInbox, markInboxUsed, UNSYNCED_KEY, BASE_KEY } from '../lib/cloud'
import { applyInbox, type InboxRow, type UnreadRow } from '../lib/inbox'
import { sameData } from '../lib/syncMerge'
import { emptyStore, isStore, STORAGE_KEY } from '../lib/storage'

export type SyncStatus = 'off' | 'signed-out' | 'loading' | 'synced' | 'saving' | 'error'

/** The last copy this device and the cloud agreed on. `version` is null while the user has no row yet. */
interface Base {
  userId: string
  version: string | null
  store: Store
}

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
/** Returns false when the browser refuses (storage full or blocked). */
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

const loadBase = (): Base | null => {
  try {
    const b = JSON.parse(read(BASE_KEY) ?? 'null') as Base | null
    return b && typeof b.userId === 'string' && isStore(b.store) ? b : null
  } catch {
    return null
  }
}
/**
 * Saved only when browser storage really holds `store`. A base newer than the saved store would make
 * the next merge read everything the cloud added as "deleted here".
 */
const saveBase = (base: Base, store: Store) => {
  if (read(STORAGE_KEY) !== JSON.stringify(store) || !write(BASE_KEY, JSON.stringify(base))) write(BASE_KEY, null)
}

const message = (e: unknown) => (e as { message?: string })?.message || 'Unknown error'

/**
 * Keeps the store in a Supabase row for the signed-in user.
 * Every save names the version it is based on. If another device saved first, that copy is fetched and
 * merged record by record (lib/syncMerge.ts), then the result is saved.
 * The cloud copy is also re-read whenever the tab comes back into view.
 */
export function useCloudSync(store: Store, dispatch: (a: Action) => void) {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [status, setStatus] = useState<SyncStatus>(supabase ? 'signed-out' : 'off')
  const [error, setError] = useState<string>()
  const [ready, setReady] = useState(false)
  const [retries, setRetries] = useState(0)
  // How many new items the daily search added this session.
  const [found, setFound] = useState(0)
  const [unread, setUnread] = useState<UnreadRow[]>([])
  const [inboxError, setInboxError] = useState(false)

  const base = useRef<Base | null>(null)
  // Who the running requests are for; anything that finishes after a sign-out is ignored.
  const active = useRef<string | null>(null)
  // Inbox rows already in the store, cleared from the inbox once a save includes them.
  const pending = useRef<InboxRow[]>([])
  const latest = useRef(store)
  useLayoutEffect(() => {
    latest.current = store
  })

  // One cloud request at a time, so a save never overtakes the read it depends on.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const enqueue = useCallback((uid: string, job: () => Promise<void>) => {
    const run = queue.current.then(async () => {
      if (active.current !== uid) return
      try {
        await job()
      } catch (e) {
        if (active.current !== uid) return
        setStatus('error')
        setError(message(e))
      }
    })
    queue.current = run
    return run
  }, [])

  /** Applies a change and its base in one commit, so no save can see one without the other. */
  const commit = useCallback((action: Action, next?: Base) => {
    flushSync(() => {
      dispatch(action)
      if (next) base.current = next
    })
  }, [dispatch])

  /** Brings in the cloud copy. Returns false if it hasn't changed since the last look. */
  const pull = useCallback(async (uid: string): Promise<boolean> => {
    const remote = await fetchCloud(uid)
    if (active.current !== uid) return false
    const known = base.current
    if (!remote) {
      if (known?.userId === uid && known.version === null) return false
      const next = { userId: uid, version: null, store: emptyStore() }
      // Data left by another account is not this user's to upload.
      if (known && known.userId !== uid) commit({ type: 'replace', store: emptyStore() }, next)
      else base.current = next
      return true
    }
    if (known?.userId === uid && known.version === remote.version) return false
    const next = { userId: uid, ...remote }
    if (known?.userId === uid) commit({ type: 'sync', base: known.store, remote: remote.store }, next)
    else if (!known && read(UNSYNCED_KEY) === '1') commit({ type: 'sync', base: null, remote: remote.store }, next)
    else commit({ type: 'replace', store: remote.store }, next)
    return true
  }, [commit])

  /** Records that the cloud holds `base`, and clears inbox rows that are safely in it. */
  const settle = useCallback(async () => {
    const b = base.current
    if (!b) return
    saveBase(b, latest.current)
    const clean = sameData(latest.current, b.store)
    write(UNSYNCED_KEY, clean ? null : '1')
    setStatus(clean ? 'synced' : 'saving')
    setError(undefined)
    if (!pending.current.length) return
    const { added, used } = applyInbox(b.store, pending.current, new Date())
    if (added) return
    try {
      await markInboxUsed(used)
      pending.current = []
      setInboxError(false)
    } catch {
      // The rows come back on the next check and match the records already added.
      setInboxError(true)
    }
  }, [])

  const save = useCallback((uid: string) => enqueue(uid, async () => {
    for (let tries = 0; base.current && !sameData(latest.current, base.current.store); tries++) {
      if (tries === 5) throw new Error("Your other device keeps saving at the same time")
      const mine = latest.current
      const version = await pushCloud(uid, mine, base.current.version)
      if (active.current !== uid) return
      if (version !== null) {
        base.current = { userId: uid, version, store: mine }
        break
      }
      // Another device saved first: merge its copy, then save the result.
      if (!(await pull(uid))) throw new Error("The change couldn't be saved")
      if (active.current !== uid) return
    }
    await settle()
  }), [enqueue, pull, settle])

  useEffect(() => {
    if (!supabase) return
    const take = (s: { user: { id: string; email?: string } } | null) =>
      setUser((u) => (u?.id === s?.user.id ? u : s ? { id: s.user.id, email: s.user.email } : null))
    supabase.auth.getSession().then(({ data }) => take(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => take(session))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = user?.id
  useEffect(() => {
    setReady(false)
    if (!supabase) return
    if (!userId) {
      setStatus('signed-out')
      // Another tab may have signed out and emptied this browser. Forget the old cloud copy then,
      // or the next sign-in would read "nothing here" as "everything was deleted".
      const { tenders, leads, events } = latest.current
      if (!tenders.length && !leads.length && !events.length) {
        base.current = null
        write(BASE_KEY, null)
        write(UNSYNCED_KEY, null)
      }
      return
    }
    active.current = userId
    base.current ??= loadBase()
    setStatus('loading')
    void enqueue(userId, async () => {
      await pull(userId)
      if (active.current === userId) setReady(true)
    })
    return () => {
      active.current = null
    }
  }, [userId, retries, enqueue, pull])

  useEffect(() => {
    if (!userId || !ready) return
    const b = base.current
    if (b && sameData(store, b.store)) {
      void enqueue(userId, settle)
      return
    }
    write(UNSYNCED_KEY, '1')
    if (b) saveBase(b, store)
    setStatus('saving')
    const timer = setTimeout(() => void save(userId), 800)
    return () => clearTimeout(timer)
  }, [store, userId, ready, enqueue, save, settle])

  // Read the daily search's suggestions once the cloud copy is loaded. Whenever the tab comes back
  // into view, read the cloud copy again first, so an old tab never works from stale data.
  useEffect(() => {
    if (!userId || !ready) return
    let busy = false
    const readInbox = async () => {
      try {
        const rows = await fetchInbox()
        if (active.current !== userId) return
        const res = applyInbox(latest.current, rows, new Date())
        setUnread(res.unread)
        setInboxError(false)
        if (!res.used.length) return
        pending.current = rows.filter((r) => res.used.includes(r.id))
        commit({ type: 'inbox', rows: pending.current })
        if (res.added) setFound((n) => n + res.added)
      } catch {
        if (active.current === userId) setInboxError(true)
      }
    }
    const refresh = async () => {
      if (busy || document.visibilityState === 'hidden') return
      busy = true
      await enqueue(userId, async () => {
        await pull(userId)
        if (active.current === userId) await readInbox()
      })
      // Also retries a save that failed while the tab was away.
      await save(userId)
      busy = false
    }
    void enqueue(userId, readInbox)
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [userId, ready, enqueue, pull, save, commit])

  const signIn = useCallback(async (email: string) => {
    const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } })
    if (!error) return undefined
    return /rate limit/i.test(error.message) ? 'Too many sign-in emails. Try again in about an hour.' : message(error)
  }, [])

  /** Email and password, for the iPhone home-screen app: it has its own storage, so the emailed link can't sign it in. */
  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const { error } = await supabase!.auth.signInWithPassword({ email, password })
    if (!error) return undefined
    return /invalid login/i.test(error.message)
      ? 'Wrong email or password. No password yet? Sign in with the emailed link on a computer, then set one in the ⋯ menu.'
      : message(error)
  }, [])

  const setPassword = useCallback(async (password: string) => {
    const { error } = await supabase!.auth.updateUser({ password })
    return error ? message(error) : undefined
  }, [])

  /** Saves first, then signs out and empties this browser, so the next person here sees nothing. */
  const signOut = useCallback(async () => {
    if (!supabase || !userId) return
    const fail = (why: string) => {
      setStatus('error')
      setError(why)
    }
    if (ready) await save(userId)
    const b = base.current
    const unsaved = b?.userId === userId ? !sameData(latest.current, b.store) : read(UNSYNCED_KEY) === '1'
    if (unsaved) return fail("You're still signed in because your last changes aren't saved yet. Retry, or export them first.")
    const { error } = await supabase.auth.signOut()
    if (error) return fail(message(error))
    active.current = null
    base.current = null
    pending.current = []
    write(BASE_KEY, null)
    write(UNSYNCED_KEY, null)
    setFound(0)
    setUnread([])
    setInboxError(false)
    setError(undefined)
    commit({ type: 'replace', store: emptyStore() })
  }, [userId, ready, save, commit])

  const discardUnread = useCallback(async () => {
    try {
      await markInboxUsed(unread.map((r) => r.id))
      setUnread([])
    } catch {
      setInboxError(true)
    }
  }, [unread])
  const retry = useCallback(() => setRetries((n) => n + 1), [])

  return { status, error, email: user?.email, found, unread, inboxError, signIn, signInWithPassword, setPassword, signOut, retry, discardUnread }
}

export type CloudSync = ReturnType<typeof useCloudSync>
