import type { Store } from '../types'
import { buildSampleData } from './sampleData'

export const STORAGE_KEY = 'durlin-cc:v1'

export const emptyStore = (): Store => ({ version: 1, tenders: [], leads: [], events: [], deleted: [] })

function isStore(v: unknown): v is Store {
  const s = v as Store
  return (
    !!s && s.version === 1 &&
    Array.isArray(s.tenders) && Array.isArray(s.leads) && Array.isArray(s.events) && Array.isArray(s.deleted)
  )
}

export function loadStore(storage: Storage, now: Date): { store: Store; warning?: string } {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return { store: buildSampleData(now) }
  try {
    const parsed = JSON.parse(raw)
    if (isStore(parsed)) return { store: parsed }
  } catch {
    // fall through to the corrupt path
  }
  const backupKey = `${STORAGE_KEY}:corrupt-${now.getTime()}`
  try {
    storage.setItem(backupKey, raw)
  } catch {
    // backup is best effort; the original key is left untouched either way
  }
  return {
    store: emptyStore(),
    warning: `Saved data couldn't be read, so the dashboard started empty. The original was kept under "${backupKey}" in browser storage. Nothing is overwritten until you make a change.`,
  }
}

export function saveStore(storage: Storage, store: Store): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}
