import type { Feed, Store, AnyRecord } from '../types'
import type { AnyPartial } from '../lib/import/normalize'
import { matchKeys } from '../lib/import/merge'

export type Action =
  | { type: 'add'; feed: Feed; record: AnyRecord }
  | { type: 'update'; feed: Feed; id: string; patch: AnyPartial }
  | { type: 'remove'; feed: Feed; id: string }
  | { type: 'replace'; store: Store }

export function storeReducer(state: Store, action: Action, now: Date): Store {
  switch (action.type) {
    case 'replace':
      return action.store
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
