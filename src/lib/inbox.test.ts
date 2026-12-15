import { emptyStore } from './storage'
import { applyInbox, type InboxRow } from './inbox'

const NOW = new Date('2026-12-14T03:00:00.000Z')
const tender = {
  title: 'Cloud hosting for e-Office',
  authority: 'Kerala IT Mission',
  portal: 'Kerala e-Tenders',
  domain: 'DevOps/Cloud Infrastructure',
  deadline: '2026-12-30T11:30:00.000Z',
  url: 'https://etenders.kerala.gov.in/x',
}
const row = (id: number, feed: InboxRow['feed'], item: Record<string, unknown>): InboxRow => ({ id, feed, item })

test('new inbox items are added as auto-found records with their default status', () => {
  const { store, added, used } = applyInbox(emptyStore(), [row(1, 'tenders', tender)], NOW)
  expect(added).toBe(1)
  expect(used).toEqual([1])
  expect(store.tenders[0]).toMatchObject({ ...tender, source: 'auto', status: 'New', createdAt: NOW.toISOString() })
})

test('an item already on the dashboard is not added twice', () => {
  const first = applyInbox(emptyStore(), [row(1, 'tenders', tender)], NOW).store
  const { store, added, used } = applyInbox(first, [row(2, 'tenders', { ...tender, title: 'cloud hosting for E-Office ' })], NOW)
  expect(added).toBe(0)
  expect(used).toEqual([2])
  expect(store.tenders).toHaveLength(1)
})

test('an item you deleted does not come back', () => {
  const first = applyInbox(emptyStore(), [row(1, 'tenders', tender)], NOW).store
  const deleted = { ...first, tenders: [], deleted: ['tenders:ta:cloud hosting for e-office|kerala it mission'] }
  const again = applyInbox(deleted, [row(2, 'tenders', tender)], NOW)
  expect(again.store.tenders).toHaveLength(0)
  expect(again.used).toEqual([2])
})

test('items the dashboard cannot read stay in the inbox with a reason, the rest still go in', () => {
  const bad = row(1, 'tenders', { ...tender, portal: 'Somewhere' })
  const odd = { id: 2, feed: 'memes', item: {} } as unknown as InboxRow
  const good = row(3, 'events', { name: 'Huddle Global', date: '2027-01-20', location: 'Trivandrum', targetAudience: 'Startups, investors' })
  const { store, added, used, unread } = applyInbox(emptyStore(), [bad, odd, good], NOW)
  expect(added).toBe(1)
  expect(used).toEqual([3])
  expect(unread).toMatchObject([{ id: 1, label: tender.title, reason: expect.stringContaining('portal') }, { id: 2 }])
  expect(store.events[0]).toMatchObject({ name: 'Huddle Global', source: 'auto', attending: false })
})

test('the inbox cannot overwrite your status or notes on an existing record', () => {
  const first = applyInbox(emptyStore(), [row(1, 'tenders', tender)], NOW).store
  const mine = { ...first, tenders: [{ ...first.tenders[0], status: 'Bidding' as const, notes: 'call Keltron' }] }
  const { store } = applyInbox(mine, [row(2, 'tenders', { ...tender, status: 'Passed', notes: 'x', source: 'manual' })], NOW)
  expect(store.tenders[0]).toMatchObject({ status: 'Bidding', notes: 'call Keltron', source: 'auto' })
})

test('reading the same row twice, or on two devices, gives one record with one id', () => {
  const a = applyInbox(emptyStore(), [row(9, 'tenders', tender)], NOW).store
  const b = applyInbox(emptyStore(), [row(9, 'tenders', tender)], NOW).store
  expect(a.tenders[0].id).toBe(b.tenders[0].id)
  expect(applyInbox(a, [row(9, 'tenders', tender)], NOW)).toMatchObject({ added: 0, used: [9] })
})

test("the search's unconfirmed exemption never overwrites the answer you set", () => {
  const first = applyInbox(emptyStore(), [row(1, 'tenders', { ...tender, dpiitExemption: false })], NOW).store
  expect(first.tenders[0].dpiitExemption).toBeUndefined()
  const mine = { ...first, tenders: [{ ...first.tenders[0], dpiitExemption: true, dpiitConfirmed: true }] }
  expect(applyInbox(mine, [row(2, 'tenders', { ...tender, dpiitExemption: false })], NOW).store.tenders[0].dpiitExemption).toBe(true)
})
