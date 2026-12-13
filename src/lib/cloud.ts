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

export async function fetchCloud(userId: string): Promise<Store | null> {
  const { data, error } = await supabase!.from('dashboards').select('data').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return data && isStore(data.data) ? data.data : null
}

export async function pushCloud(userId: string, store: Store): Promise<void> {
  const { error } = await supabase!
    .from('dashboards')
    .upsert({ user_id: userId, data: store, updated_at: new Date().toISOString() })
  if (error) throw error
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
