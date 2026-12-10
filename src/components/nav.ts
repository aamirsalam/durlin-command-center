import type { Feed } from '../types'

export type Preset = 'deadlinesUnder7d' | 'pitches' | 'meetings' | 'active'
export type TabFilter = { tab: Feed; preset?: Preset }

export const PRESET_LABELS: Record<Preset, string> = {
  active: 'Active tenders',
  pitches: 'Subcontracting outreach',
  deadlinesUnder7d: 'Due within 7 days',
  meetings: 'Upcoming meetings',
}
