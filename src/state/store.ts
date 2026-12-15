import type { Feed, Store, AnyRecord } from '../types'
import type { AnyPartial } from '../lib/import/normalize'
import { matchKeys } from '../lib/import/merge'
import { mergeStores } from '../lib/syncMerge'
import { emptyStore } from '../lib/storage'
import { applyInbox, type InboxRow } from '../lib/inbox'

export type Action =
  | { type: 'add'; feed: Feed; record: AnyRecord }
  | { type: 'update'; feed: Feed; id: string; patch: AnyPartial }
  | { type: 'remove'; feed: Feed; id: string }
  | { type: 'replace'; store: Store }
  | { type: 'sync'; base: Store | null; remote: Store }
  | { type: 'clear' }
  | { type: 'reset'; sample: Store }
  | { type: 'inbox'; rows: InboxRow[] }
  | { type: 'removeSample' }

export function storeReducer(state: Store, action: Action, now: Date): Store {
  switch (action.type) {
    case 'replace':
      return action.store
    case 'sync':
      return mergeStores(action.base, state, action.remote)
    case 'clear':
      // Keeps the list of deleted items, so the daily search and imports don't bring them back.
      return { ...emptyStore(), deleted: state.deleted }
    case 'reset': {
      const back = new Set((['tenders', 'leads', 'events'] as Feed[]).flatMap((f) => action.sample[f].flatMap((r) => matchKeys(f, r))))
      return { ...action.sample, deleted: state.deleted.filter((k) => !back.has(k)) }
    }
    case 'inbox':
      return applyInbox(state, action.rows, now).store
    case 'removeSample':
      return {
        ...state,
        tenders: state.tenders.filter((r) => r.source !== 'sample'),
        leads: state.leads.filter((r) => r.source !== 'sample'),
        events: state.events.filter((r) => r.source !== 'sample'),
      }
    case 'add':
      return { ...state, [action.feed]: [...state[action.feed], action.record] }
    case 'update':
      return {
        ...state,
        [action.feed]: (state[action.feed] as AnyRecord[]).map((r) =>
          r.id === action.id ? { ...r, ...action.patch, updatedAt: now.toISOString() } : r,
        ),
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
