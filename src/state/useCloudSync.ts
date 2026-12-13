import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Store } from '../types'
import type { Action } from './store'
import { supabase, fetchCloud, pushCloud, fetchInbox, markInboxUsed, UNSYNCED_KEY } from '../lib/cloud'
import { applyInbox } from '../lib/inbox'

export type SyncStatus = 'off' | 'signed-out' | 'loading' | 'synced' | 'saving' | 'error'

const unsynced = {
  get: () => {
    try {
      return localStorage.getItem(UNSYNCED_KEY) === '1'
    } catch {
      return false
    }
  },
  set: (on: boolean) => {
    try {
      if (on) localStorage.setItem(UNSYNCED_KEY, '1')
      else localStorage.removeItem(UNSYNCED_KEY)
    } catch {
      // storage blocked: the cloud copy is then the only copy, nothing to flag
    }
  },
}

const message = (e: unknown) => (e as { message?: string })?.message || 'Unknown error'

/**
 * Keeps the store in a Supabase row for the signed-in user.
 * On sign-in the cloud copy wins, unless this device has changes the cloud never got;
 * after that, every change is pushed 800 ms after the last edit.
 * shortcut: last write wins across devices, fine for one person; add per-record merging if a team shares it.
 */
export function useCloudSync(store: Store, dispatch: (a: Action) => void) {
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [status, setStatus] = useState<SyncStatus>(supabase ? 'signed-out' : 'off')
  const [error, setError] = useState<string>()
  const [ready, setReady] = useState(false)
  const [retries, setRetries] = useState(0)
  // How many new items the daily search added this session.
  const [found, setFound] = useState(0)
  // JSON of what the cloud holds, so unchanged stores are never re-sent.
  const synced = useRef<string | null>(null)
  const latest = useRef(store)
  useLayoutEffect(() => {
    latest.current = store
  })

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
    synced.current = null
    setReady(false)
    if (!supabase) return
    if (!userId) {
      setStatus('signed-out')
      return
    }
    let cancelled = false
    setStatus('loading')
    ;(async () => {
      try {
        const cloud = unsynced.get() ? null : await fetchCloud(userId)
        if (cancelled) return
        if (cloud) {
          synced.current = JSON.stringify(cloud)
          dispatch({ type: 'replace', store: cloud })
        } else {
          // First sign-in (no row yet) or local changes pending: this device's copy goes up.
          const mine = latest.current
          await pushCloud(userId, mine)
          if (cancelled) return
          synced.current = JSON.stringify(mine)
          unsynced.set(false)
        }
        setStatus('synced')
        setError(undefined)
        setReady(true)
      } catch (e) {
        if (cancelled) return
        setStatus('error')
        setError(message(e))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, dispatch, retries])

  useEffect(() => {
    if (!userId || !ready) return
    const json = JSON.stringify(store)
    if (json === synced.current) return
    unsynced.set(true)
    setStatus('saving')
    const timer = setTimeout(async () => {
      try {
        await pushCloud(userId, store)
        synced.current = json
        unsynced.set(false)
        setStatus('synced')
        setError(undefined)
      } catch (e) {
        setStatus('error')
        setError(message(e))
      }
    }, 800)
    return () => clearTimeout(timer)
  }, [store, userId, ready])

  // Pull the daily search's suggestions once the cloud copy is loaded, and again whenever the tab comes back into view.
  useEffect(() => {
    if (!userId || !ready) return
    let busy = false
    const check = async () => {
      if (busy || document.visibilityState === 'hidden') return
      busy = true
      try {
        const rows = await fetchInbox()
        if (rows.length) {
          const { added } = applyInbox(latest.current, rows, new Date())
          dispatch({ type: 'inbox', rows })
          if (added) setFound((n) => n + added)
          // Cleared even if the save below fails: the items are in the browser copy, which pushes on the next change.
          await markInboxUsed(rows.map((r) => r.id))
        }
      } catch {
        // The inbox is a nice-to-have; a failed check retries next time the tab is opened.
      } finally {
        busy = false
      }
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [userId, ready, dispatch])

  const signIn = useCallback(async (email: string) => {
    const { error } = await supabase!.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } })
    if (!error) return undefined
    return /rate limit/i.test(error.message) ? 'Too many sign-in emails. Try again in about an hour.' : message(error)
  }, [])
  const signOut = useCallback(() => void supabase?.auth.signOut(), [])
  const retry = useCallback(() => setRetries((n) => n + 1), [])

  return { status, error, email: user?.email, found, signIn, signOut, retry }
}

export type CloudSync = ReturnType<typeof useCloudSync>
