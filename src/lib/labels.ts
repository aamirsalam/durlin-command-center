import type { AnyRecord, Lead, SignalType, Tender } from '../types'

export type DpiitStatus = 'Yes' | 'No' | 'Not confirmed'

/** The daily search sends `false` when it simply couldn't tell, so only your own No counts on auto-found tenders. */
export function dpiitStatus(t: Pick<Tender, 'dpiitExemption' | 'dpiitConfirmed' | 'source'>): DpiitStatus {
  if (t.dpiitExemption) return 'Yes'
  if (t.dpiitExemption === false && (t.dpiitConfirmed || t.source !== 'auto')) return 'No'
  return 'Not confirmed'
}

/** Contractors found before "Government contractor" existed were filed under Other. */
export const signalOf = (l: Pick<Lead, 'signalType' | 'signalDetail'>): SignalType =>
  l.signalType === 'Other' && /^government contractor\b/i.test(l.signalDetail ?? '') ? 'Government contractor' : l.signalType

/** Notes that say something still needs checking before you act. */
export const needsCheck = (r: Pick<AnyRecord, 'notes'>) =>
  /\bnot (yet )?(confirmed|readable|stated|verified)\b|\bunconfirmed\b|\bprovisional\b|\bverify\b/i.test(r.notes ?? '')

/** The address if it is a normal web link, otherwise undefined. Links come from imports and the daily search. */
export function webLink(url: string | undefined): string | undefined {
  if (!url) return undefined
  try {
    const u = new URL(url.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}
