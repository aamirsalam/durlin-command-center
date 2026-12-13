import { PORTALS, TENDER_STATUSES, OUTREACH_STATUSES, DEFAULT_CHECKLIST } from './types'

test('enums match spec', () => {
  expect(PORTALS).toEqual(['Kerala e-Tenders', 'GeM', 'CPPP', 'KSUM', 'Other government'])
  expect(TENDER_STATUSES).toEqual(['New', 'Subcontracting Outreach', 'Bidding', 'Passed'])
  expect(OUTREACH_STATUSES).toEqual(['Not Contacted', 'Contacted', 'Replied', 'Meeting Scheduled', 'Proposal Sent', 'Won', 'Lost'])
  expect(DEFAULT_CHECKLIST).toHaveLength(5)
})
