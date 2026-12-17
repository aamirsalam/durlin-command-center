import type { Store } from '../types'

export const STORAGE_KEY = 'durlin-cc:v1'

export const emptyStore = (): Store => ({ version: 1, tenders: [], leads: [], events: [], deleted: [] })

/**
 * The app once came with sample records (`source: 'sample'`). They are dropped wherever data comes in,
 * so an old device or an old export can't bring them back. Returns the same object when there are none.
 */
export function withoutSample(s: Store): Store {
  const keep = <T extends { source: string }>(list: T[]) => list.filter((r) => r.source !== 'sample')
  if (![...s.tenders, ...s.leads, ...s.events].some((r) => r.source === 'sample')) return s
  return { ...s, tenders: keep(s.tenders), leads: keep(s.leads), events: keep(s.events) }
}

export function isStore(v: unknown): v is Store {
  const s = v as Store
  return (
    !!s && s.version === 1 &&
    Array.isArray(s.tenders) && Array.isArray(s.leads) && Array.isArray(s.events) && Array.isArray(s.deleted)
  )
}

export const BLOCKED_WARNING =
  "This browser is blocking site storage, so nothing you change here will be saved. Allow site data for this page, or export before closing the tab."

export function loadStore(storage: Storage, now: Date): { store: Store; warning?: string; blocked?: boolean } {
  let raw: string | null
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return { store: emptyStore(), warning: BLOCKED_WARNING, blocked: true }
  }
  if (raw === null) return { store: emptyStore() }
  try {
    const parsed = JSON.parse(raw)
    if (isStore(parsed)) return { store: withoutSample(parsed) }
  } catch {
    // fall through to the corrupt path
  }
  const backupKey = `${STORAGE_KEY}:corrupt-${now.getTime()}`
  let backedUp = true
  try {
    storage.setItem(backupKey, raw)
  } catch {
    backedUp = false
  }
  return {
    store: emptyStore(),
    warning: backedUp
      ? `Saved data couldn't be read, so the dashboard started empty. The original was kept under "${backupKey}" in browser storage. Nothing is overwritten until you make a change.`
      : `Saved data couldn't be read, so the dashboard started empty. A backup copy couldn't be made, so the original is still under "${STORAGE_KEY}" and will be replaced as soon as you make a change. Copy it out of browser storage first if you need it.`,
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
