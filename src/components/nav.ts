import type { Feed } from '../types'

export type Preset = 'deadlinesUnder7d' | 'pitches' | 'meetings' | 'active'
export type TabFilter = { tab: Feed; preset?: Preset }

export const PRESET_LABELS: Record<Preset, string> = {
  active: 'Active tenders',
  pitches: 'Subcontracting outreach',
  deadlinesUnder7d: 'Due within 7 days',
  meetings: 'Upcoming meetings',
}

export interface TenderFilters { portals: string[]; domains: string[]; statuses: string[]; primeOnly: boolean; dpiitOnly: boolean }
export const NO_TENDER_FILTERS: TenderFilters = { portals: [], domains: [], statuses: [], primeOnly: false, dpiitOnly: false }

export interface LeadFilters { cities: string[]; signals: string[]; statuses: string[] }
export const NO_LEAD_FILTERS: LeadFilters = { cities: [], signals: [], statuses: [] }

export const tabId = (f: Feed) => `tab-${f}`
export const PANEL_ID = 'feed-panel'
