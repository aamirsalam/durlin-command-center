import { createClient } from '@supabase/supabase-js'
import type { Store } from '../types'
import { isStore } from './storage'
import type { InboxRow } from './inbox'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Null when the app is built without Supabase settings: it then runs browser-only, as before. */
export const supabase = url && key ? createClient(url, key) : null

/** Set while a change made on this device has not reached the cloud yet. */
export const UNSYNCED_KEY = 'durlin-cc:unsynced'

/** The last cloud copy this browser agreed with, kept so later edits can be merged instead of overwritten. */
export const BASE_KEY = 'durlin-cc:base'

export interface CloudCopy {
  store: Store
  /** The row's `updated_at`. A save only goes through if the row still has it. */
  version: string
}

export async function fetchCloud(userId: string): Promise<CloudCopy | null> {
  const { data, error } = await supabase!.from('dashboards').select('data, updated_at').eq('user_id', userId).maybeSingle()
  if (error) throw error
  if (!data) return null
  if (!isStore(data.data)) throw new Error("The synced copy couldn't be read, so nothing was changed")
  return { store: data.data, version: data.updated_at }
}

/** Saves over `version` only. Returns the new version, or null when another device saved first. */
export async function pushCloud(userId: string, store: Store, version: string | null): Promise<string | null> {
  const row = { data: store, updated_at: new Date().toISOString() }
  const table = supabase!.from('dashboards')
  const { data, error } = version === null
    ? await table.insert({ user_id: userId, ...row }).select('updated_at').maybeSingle()
    : await table.update(row).eq('user_id', userId).eq('updated_at', version).select('updated_at').maybeSingle()
  if (error?.code === '23505') return null // the row was created meanwhile
  if (error) throw error
  return data?.updated_at ?? null
}

/** Unread suggestions from the daily search agent. Row level security limits this to the signed-in user. */
export async function fetchInbox(): Promise<InboxRow[]> {
  const { data, error } = await supabase!.from('inbox').select('id, feed, item').order('id').limit(500)
  if (error) throw error
  return data as InboxRow[]
}

export async function markInboxUsed(ids: number[]): Promise<void> {
  if (!ids.length) return
  const { error } = await supabase!.from('inbox').delete().in('id', ids)
  if (error) throw error
}
