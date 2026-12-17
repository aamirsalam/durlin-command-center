import { findDuplicates, mergeInto, matchKeys } from './merge'
import { storeReducer } from '../../state/store'
import { emptyStore } from '../storage'
import type { Store, Tender, EventItem, Lead } from '../../types'

const now = new Date('2026-12-17T08:00:00Z')
const OLD = '2026-12-15T00:00:00.000Z'

// The real pairs that reached the dashboard before look-alikes were merged on arrival.
const hll = {
  id: 'h1', createdAt: OLD, updatedAt: OLD, source: 'auto', portal: 'GeM', domain: 'Application Maintenance', estimatedValue: null,
  primeContractorMatch: false, status: 'New',
  title: 'Hiring of Consultants - Milestone/Deliverable Based - Implementation of an Integrated Cloud-Based Project Management Software with Licenses, Customization and Post-Implementation Support',
  authority: 'HLL Lifecare Limited (Thiruvananthapuram)', deadline: '2026-12-21T11:30:00.000Z', referenceNo: 'GEM/2026/B/8384310',
} as Tender
const hllCopy = {
  ...hll, id: 'h2', referenceNo: undefined, url: 'https://b.example/2', notes: 'P2. LLP allowed.',
  title: 'Implementation of an Integrated Cloud-Based Project Management Software with licenses, customization and post-implementation support',
  authority: 'HLL Lifecare Limited, Thiruvananthapuram',
} as Tender
const tour = {
  id: 'e1', createdAt: OLD, updatedAt: OLD, source: 'auto', name: 'Kerala Startup Mission Innovation Tour (Trivandrum edition)',
  date: '2026-12-18T18:30:00.000Z', location: 'Trivandrum', targetAudience: 'Startups', url: 'https://e.example/tour', checklist: [], attending: false,
} as EventItem
const tourCopy = { ...tour, id: 'e2', name: 'Kerala Startup Mission Innovation Tour 2026, Trivandrum session', date: '2026-12-19T05:30:00.000Z', organizer: 'KSUM' } as EventItem
const store = (s: Partial<Store>): Store => ({ ...emptyStore(), ...s })
const ids = (s: Store) => findDuplicates(s).map((p) => [p.feed, p.keep.id, p.drop.id])

test('finds the tender and the event that arrived twice, suggesting the one with the bid number or more details', () => {
  expect(ids(store({ tenders: [hllCopy, hll], events: [tour, tourCopy] }))).toEqual([['tenders', 'h1', 'h2'], ['events', 'e2', 'e1']])
})

test('records that only look alike to a person are not flagged', () => {
  const other = { ...hllCopy, id: 'h3', authority: 'Kerala Water Authority' }
  const nextYear = { ...tourCopy, id: 'e3', date: '2027-12-19T05:30:00.000Z' }
  expect(findDuplicates(store({ tenders: [hll, other], events: [tour, nextYear] }))).toEqual([])
})

test('two records with the same key are flagged too, whoever added them', () => {
  const lead = { id: 'l1', createdAt: OLD, updatedAt: OLD, source: 'manual', company: 'Spericorn', city: 'Kochi', signalType: 'Other', priorityScore: 50, outreachStatus: 'Not Contacted' } as Lead
  expect(ids(store({ leads: [lead, { ...lead, id: 'l2', source: 'auto' }] }))).toEqual([['leads', 'l1', 'l2']])
})

test('merging fills the kept record\'s gaps and adds the other\'s notes, without overwriting', () => {
  const kept = mergeInto({ ...hll, notes: 'Called HLL.' }, hllCopy) as Tender
  expect(kept).toMatchObject({ id: 'h1', title: hll.title, referenceNo: hll.referenceNo, url: hllCopy.url, notes: 'Called HLL.\n\nP2. LLP allowed.' })
})

test('your progress on the dropped record is kept', () => {
  const kept = mergeInto(hll, { ...hllCopy, status: 'Bidding' }) as Tender
  expect(kept.status).toBe('Bidding')
  const done = [{ id: 'c', text: 'Prepare 30-sec pitch', done: true }]
  expect((mergeInto(tour, { ...tourCopy, checklist: done, attending: true }) as EventItem)).toMatchObject({ checklist: done, attending: true })
})

test('the merge action keeps one record, removes the other, and stops it coming back', () => {
  const s = storeReducer(store({ tenders: [hll, hllCopy] }), { type: 'merge', feed: 'tenders', keepId: 'h1', dropId: 'h2' }, now)
  expect(s.tenders).toMatchObject([{ id: 'h1', url: hllCopy.url, updatedAt: now.toISOString() }])
  expect(s.deleted).toEqual(expect.arrayContaining(matchKeys('tenders', hllCopy)))
  expect(findDuplicates(s)).toEqual([])
})

test('merging a pair that no longer exists changes nothing', () => {
  const s = store({ tenders: [hll] })
  expect(storeReducer(s, { type: 'merge', feed: 'tenders', keepId: 'h1', dropId: 'gone' }, now)).toBe(s)
})
