import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EventsTab } from './EventsTab'
import type { EventItem } from '../../types'

const now = new Date('2026-12-10T00:00:00Z')
const day = (n: number) => new Date(now.getTime() + n * 86400_000).toISOString()
const checklist = [
  { id: '1', text: 'Research attendee list', done: true },
  { id: '2', text: 'Prepare 30-sec pitch', done: true },
  { id: '3', text: 'Print/share capability deck', done: false },
  { id: '4', text: 'Identify 3 people to meet', done: false },
  { id: '5', text: 'Follow up within 48 h', done: false },
]
const e = (over: Partial<EventItem>): EventItem => ({
  id: 'x', createdAt: '', updatedAt: '', source: 'sample', name: 'E', date: day(5), location: 'Kochi',
  targetAudience: 'CIOs', checklist, attending: false, ...over,
})
const events = [
  e({ id: 'late', name: 'Infopark Partner Connect', date: day(20) }),
  e({ id: 'soon', name: 'KSUM Startup Mixer', date: day(2) }),
  e({ id: 'past', name: 'Old Huddle', date: day(-5) }),
]

const renderTab = () => {
  const dispatch = vi.fn()
  render(<EventsTab events={events} search="" now={now} onOpen={() => {}} onEdit={() => {}} dispatch={dispatch} onQuickAdd={() => {}} onImport={() => {}} />)
  return dispatch
}
const card = (name: string) => screen.getByRole('heading', { name }).closest('article')!

test('upcoming events in date order, past events collapsed', () => {
  renderTab()
  const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  expect(names).toEqual(['KSUM Startup Mixer', 'Infopark Partner Connect'])
  expect(screen.getByText(/past events \(1\)/i)).toBeInTheDocument()
})

test('shows checklist progress', () => {
  renderTab()
  expect(within(card('KSUM Startup Mixer')).getByText('2/5')).toBeInTheDocument()
})

test('ticking an item dispatches the new checklist', async () => {
  const dispatch = renderTab()
  await userEvent.click(within(card('KSUM Startup Mixer')).getByRole('checkbox', { name: 'Print/share capability deck' }))
  expect(dispatch).toHaveBeenCalledWith({ type: 'update', feed: 'events', id: 'soon', patch: { checklist: checklist.map((c) => (c.id === '3' ? { ...c, done: true } : c)) } })
})

test('adding and removing checklist items', async () => {
  const dispatch = renderTab()
  const c = within(card('KSUM Startup Mixer'))
  await userEvent.type(c.getByRole('textbox', { name: /add checklist item/i }), 'Bring visiting cards{Enter}')
  const added = dispatch.mock.calls[0][0].patch.checklist
  expect(added).toHaveLength(6)
  expect(added[5]).toMatchObject({ text: 'Bring visiting cards', done: false })
  await userEvent.click(c.getByRole('button', { name: /remove follow up within 48 h/i }))
  expect(dispatch.mock.calls[1][0].patch.checklist.map((x: { id: string }) => x.id)).toEqual(['1', '2', '3', '4'])
})

test('attending toggle', async () => {
  const dispatch = renderTab()
  await userEvent.click(within(card('KSUM Startup Mixer')).getByRole('switch', { name: /attending/i }))
  expect(dispatch).toHaveBeenCalledWith({ type: 'update', feed: 'events', id: 'soon', patch: { attending: true } })
})

test('a removed checklist item can be put back where it was', async () => {
  const dispatch = renderTab()
  const c = within(card('KSUM Startup Mixer'))
  await userEvent.click(c.getByRole('button', { name: /remove prepare 30-sec pitch/i }))
  await userEvent.click(c.getByRole('button', { name: 'Undo' }))
  expect(dispatch.mock.lastCall![0].patch.checklist.map((x: { id: string }) => x.id).slice(0, 2)).toEqual(['1', '2'])
})

test("today's event is upcoming even when it was saved without a time", () => {
  const today = e({ id: 't', name: 'Today Meetup', date: '2026-12-09T18:30:00.000Z' }) // 10 Dec, 00:00 IST
  render(<EventsTab events={[today]} search="" now={now} onOpen={() => {}} onEdit={() => {}} dispatch={() => {}} onQuickAdd={() => {}} onImport={() => {}} />)
  expect(within(card('Today Meetup')).getByText('Today')).toBeInTheDocument()
})
