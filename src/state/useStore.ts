import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { Store } from '../types'
import { loadStore, saveStore, emptyStore } from '../lib/storage'
import { buildSampleData } from '../lib/sampleData'
import { storeReducer, type Action } from './store'

export function useStore() {
  const [initial] = useState(() => loadStore(window.localStorage, new Date()))
  const [store, dispatch] = useReducer((s: Store, a: Action) => storeReducer(s, a, new Date()), initial.store)
  const [saveError, setSaveError] = useState(false)
  const first = useRef(true)

  useEffect(() => {
    // Don't write on first render: a corrupt value must stay put until the user changes something.
    if (first.current && initial.warning) {
      first.current = false
      return
    }
    first.current = false
    setSaveError(!saveStore(window.localStorage, store))
  }, [store, initial.warning])

  const resetToSample = useCallback(() => dispatch({ type: 'replace', store: buildSampleData(new Date()) }), [])
  const clearAll = useCallback(() => dispatch({ type: 'replace', store: emptyStore() }), [])

  return { store, dispatch, warning: initial.warning, saveError, resetToSample, clearAll }
}
