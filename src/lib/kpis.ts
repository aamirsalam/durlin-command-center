import type { Store, Tender, Lead } from '../types'

const WEEK_MS = 7 * 24 * 3600_000

export const isActiveTender = (t: Tender, now: Date) => t.status !== 'Passed' && Date.parse(t.deadline) > now.getTime()

export const isDueWithinWeek = (t: Tender, now: Date) =>
  isActiveTender(t, now) && Date.parse(t.deadline) - now.getTime() <= WEEK_MS

export const hasUpcomingMeeting = (l: Lead, now: Date) =>
  l.outreachStatus === 'Meeting Scheduled' && !!l.meetingAt && Date.parse(l.meetingAt) > now.getTime()

export function computeKpis(store: Store, now: Date) {
  return {
    activeTenders: store.tenders.filter((t) => isActiveTender(t, now)).length,
    pitchesSent: store.tenders.filter((t) => t.status === 'Subcontracting Outreach').length,
    deadlinesUnder7d: store.tenders.filter((t) => isDueWithinWeek(t, now)).length,
    scheduledMeetings: store.leads.filter((l) => hasUpcomingMeeting(l, now)).length,
  }
}

export type Kpis = ReturnType<typeof computeKpis>
