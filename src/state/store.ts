import type { Feed, Store, AnyRecord } from '../types'
import type { AnyPartial } from '../lib/import/normalize'
import { matchKeys, mergeInto } from '../lib/import/merge'
import { mergeStores } from '../lib/syncMerge'
import { emptyStore, withoutSample } from '../lib/storage'
import { applyInbox, type InboxRow } from '../lib/inbox'

export type Action =
  | { type: 'add'; feed: Feed; record: AnyRecord }
  | { type: 'update'; feed: Feed; id: string; patch: AnyPartial }
  | { type: 'remove'; feed: Feed; id: string }
  | { type: 'replace'; store: Store }
  | { type: 'sync'; base: Store | null; remote: Store }
  | { type: 'clear' }
  | { type: 'inbox'; rows: InboxRow[] }
  | { type: 'merge'; feed: Feed; keepId: string; dropId: string }

/** Sample records are dropped whatever the action, so none can come in from a sync, an import or an old device. */
export const storeReducer = (state: Store, action: Action, now: Date): Store => withoutSample(reduce(state, action, now))

function reduce(state: Store, action: Action, now: Date): Store {
  switch (action.type) {
    case 'replace':
      return action.store
    case 'sync':
      return mergeStores(action.base, state, action.remote)
    case 'clear':
      // Keeps the list of deleted items, so the daily search and imports don't bring them back.
      return { ...emptyStore(), deleted: state.deleted }
    case 'inbox':
      return applyInbox(state, action.rows, now).store
    case 'add':
      return { ...state, [action.feed]: [...state[action.feed], action.record] }
    case 'update':
      return {
        ...state,
        [action.feed]: (state[action.feed] as AnyRecord[]).map((r) =>
          r.id === action.id ? { ...r, ...action.patch, updatedAt: now.toISOString() } : r,
        ),
      }
    case 'merge': {
      const list = state[action.feed] as AnyRecord[]
      const [keep, drop] = [list.find((r) => r.id === action.keepId), list.find((r) => r.id === action.dropId)]
      if (!keep || !drop || keep === drop) return state
      const merged = { ...mergeInto(keep, drop), updatedAt: now.toISOString() } as AnyRecord
      const kept = new Set(matchKeys(action.feed, merged))
      return {
        ...state,
        [action.feed]: list.flatMap((r) => (r === keep ? [merged] : r === drop ? [] : [r])),
        // The dropped copy's keys stop the daily search adding it again.
        deleted: [...new Set([...state.deleted, ...matchKeys(action.feed, drop).filter((k) => !kept.has(k))])],
      }
    }
    case 'remove': {
      const list = state[action.feed] as AnyRecord[]
      const target = list.find((r) => r.id === action.id)
      if (!target) return state
      return {
        ...state,
        [action.feed]: list.filter((r) => r.id !== action.id),
        deleted: [...new Set([...state.deleted, ...matchKeys(action.feed, target)])],
      }
    }
  }
}
