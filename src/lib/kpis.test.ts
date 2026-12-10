import { computeKpis } from './kpis'
import type { Store, Tender, Lead } from '../types'

const now = new Date('2026-12-10T00:00:00Z')
const day = (n: number) => new Date(now.getTime() + n * 86400_000).toISOString()
const t = (status: Tender['status'], d: number) => ({ status, deadline: day(d) }) as Tender
const l = (m: number) => ({ outreachStatus: 'Meeting Scheduled', meetingAt: day(m) }) as Lead

test('KPI rules from spec §7', () => {
  const store: Store = {
    version: 1,
    tenders: [t('New', 3), t('Subcontracting Outreach', 10), t('Bidding', -1), t('Passed', 2)],
    leads: [l(1), l(-1)],
    events: [],
    deleted: [],
  }
  expect(computeKpis(store, now)).toEqual({ activeTenders: 2, pitchesSent: 1, deadlinesUnder7d: 1, scheduledMeetings: 1 })
})
