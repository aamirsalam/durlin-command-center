import { useCallback, useState } from 'react'
import { CITIES, DOMAINS, OUTREACH_STATUSES, PORTALS, SIGNAL_TYPES, TENDER_STATUSES, type Feed } from '../types'
import { NO_LEAD_FILTERS, NO_TENDER_FILTERS, PRESET_LABELS, type LeadFilters, type Preset, type TabFilter, type TenderFilters } from '../components/nav'

export interface View {
  tab: Feed
  preset?: Preset
  tenders: TenderFilters
  leads: LeadFilters
}

const FEEDS: Feed[] = ['tenders', 'leads', 'events']
const KEYS = ['tab', 'show', 'portal', 'domain', 'status', 'prime', 'dpiit', 'city', 'signal', 'outreach']

/** Reads the view from the address bar, ignoring anything it doesn't recognise. */
export function parseView(search: string): View {
  const q = new URLSearchParams(search)
  const many = (key: string, allowed: readonly string[]) => q.getAll(key).filter((v) => allowed.includes(v))
  const tab = q.get('tab') as Feed
  const show = q.get('show') ?? ''
  return {
    tab: FEEDS.includes(tab) ? tab : 'tenders',
    preset: Object.hasOwn(PRESET_LABELS, show) ? (show as Preset) : undefined,
    tenders: {
      portals: many('portal', PORTALS), domains: many('domain', DOMAINS), statuses: many('status', TENDER_STATUSES),
      primeOnly: q.get('prime') === '1', dpiitOnly: q.get('dpiit') === '1',
    },
    leads: { cities: many('city', CITIES), signals: many('signal', SIGNAL_TYPES), statuses: many('outreach', OUTREACH_STATUSES) },
  }
}

/** The query string for a view. Parameters that aren't ours (a sign-in code, for example) are kept. */
export function viewQuery(v: View, search: string): string {
  const q = new URLSearchParams(search)
  KEYS.forEach((k) => q.delete(k))
  const many = (key: string, values: string[]) => values.forEach((x) => q.append(key, x))
  if (v.tab !== 'tenders') q.set('tab', v.tab)
  if (v.preset) q.set('show', v.preset)
  many('portal', v.tenders.portals)
  many('domain', v.tenders.domains)
  many('status', v.tenders.statuses)
  if (v.tenders.primeOnly) q.set('prime', '1')
  if (v.tenders.dpiitOnly) q.set('dpiit', '1')
  many('city', v.leads.cities)
  many('signal', v.leads.signals)
  many('outreach', v.leads.statuses)
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** Tab and filters, kept in the address bar so a reload or a bookmark opens the same list. */
export function useView() {
  const [view, setView] = useState<View>(() => parseView(window.location.search))
  // Written on change only, never on load: the sign-in link's own parameters must survive until they're read.
  const update = useCallback((patch: Partial<View>) => {
    const next = { ...view, ...patch }
    const { pathname, search, hash } = window.location
    window.history.replaceState(window.history.state, '', `${pathname}${viewQuery(next, search)}${hash}`)
    setView(next)
  }, [view])
  /** Opens the exact list a KPI card counted, so leftover filters on that tab are cleared. */
  const go = useCallback(({ tab, preset }: TabFilter) => {
    update({ tab, preset, ...(preset && tab === 'tenders' && { tenders: NO_TENDER_FILTERS }), ...(preset && tab === 'leads' && { leads: NO_LEAD_FILTERS }) })
  }, [update])
  return { view, update, go }
}
