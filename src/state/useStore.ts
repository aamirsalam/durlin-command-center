import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { Store } from '../types'
import { loadStore, saveStore, emptyStore, isStore, BLOCKED_WARNING, STORAGE_KEY } from '../lib/storage'
import { buildSampleData } from '../lib/sampleData'
import { storeReducer, type Action } from './store'

/** localStorage can throw on access when the browser blocks site data. */
function getStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function useStore() {
  const [initial] = useState(() => {
    const storage = getStorage()
    if (!storage) return { storage, store: buildSampleData(new Date()), warning: BLOCKED_WARNING, blocked: true }
    return { storage, ...loadStore(storage, new Date()) }
  })
  const [store, rawDispatch] = useReducer((s: Store, a: Action) => storeReducer(s, a, new Date()), initial.store)
  const [saveError, setSaveError] = useState(!!initial.blocked)
  // Set only by user actions, so a corrupt saved value is never overwritten on load (StrictMode-safe).
  const dirty = useRef(false)

  const dispatch = useCallback((a: Action) => {
    dirty.current = true
    rawDispatch(a)
  }, [])

  useEffect(() => {
    if (initial.blocked || !initial.storage) return
    if (initial.warning && !dirty.current) return
    setSaveError(!saveStore(initial.storage, store))
  }, [store, initial])

  // Another tab saved: adopt its copy so our next save doesn't wipe its changes.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return
      try {
        const next = JSON.parse(e.newValue)
        if (isStore(next)) rawDispatch({ type: 'replace', store: next })
      } catch {
        // unreadable: keep what we have
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const resetToSample = useCallback(() => dispatch({ type: 'replace', store: buildSampleData(new Date()) }), [dispatch])
  const clearAll = useCallback(() => dispatch({ type: 'replace', store: emptyStore() }), [dispatch])

  const removeSample = useCallback(() => dispatch({ type: 'removeSample' }), [dispatch])
  return { store, dispatch, warning: initial.warning, saveError, resetToSample, clearAll, removeSample }
}
