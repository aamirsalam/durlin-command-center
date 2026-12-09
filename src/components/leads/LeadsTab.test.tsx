import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { filterLeads, sortLeads, LeadsTab, NO_LEAD_FILTERS } from './LeadsTab'
import type { Lead } from '../../types'

const now = new Date('2026-12-10T00:00:00Z')
const day = (n: number) => new Date(now.getTime() + n * 86400_000).toISOString()
const l = (over: Partial<Lead>): Lead => ({
  id: 'x', createdAt: '', updatedAt: '', source: 'sample', company: 'Co', city: 'Kochi', signalType: 'Other',
  priorityScore: 50, outreachStatus: 'Not Contacted', ...over,
})
const list = [
  l({ id: 'a', company: 'Periyar Logistics', city: 'Kochi', signalType: 'DevOps/SRE Hiring', priorityScore: 60, contactName: 'Anjali Menon' }),
  l({ id: 'b', company: 'Pooram Jewellers', city: 'Thrissur', priorityScore: 90, outreachStatus: 'Meeting Scheduled', meetingAt: day(2) }),
  l({ id: 'c', company: 'Old Meeting Co', city: 'Kochi', priorityScore: 70, outreachStatus: 'Meeting Scheduled', meetingAt: day(-2) }),
]
const ids = (x: Lead[]) => x.map((y) => y.id)
const f = (o: Partial<typeof NO_LEAD_FILTERS>) => ({ ...NO_LEAD_FILTERS, ...o })

test('filters by city, signal type and outreach status', () => {
  expect(ids(filterLeads(list, f({ cities: ['Thrissur'] }), '', undefined, now))).toEqual(['b'])
  expect(ids(filterLeads(list, f({ signals: ['DevOps/SRE Hiring'] }), '', undefined, now))).toEqual(['a'])
  expect(ids(filterLeads(list, f({ statuses: ['Meeting Scheduled'] }), '', undefined, now))).toEqual(['b', 'c'])
})

test('meetings preset keeps only upcoming meetings', () => {
  expect(ids(filterLeads(list, f({}), '', 'meetings', now))).toEqual(['b'])
})

test('search matches company or contact name', () => {
  expect(ids(filterLeads(list, f({}), 'anjali', undefined, now))).toEqual(['a'])
  expect(ids(filterLeads(list, f({}), 'POORAM', undefined, now))).toEqual(['b'])
})

test('sorts by priority score, highest first', () => {
  expect(ids(sortLeads(list))).toEqual(['b', 'c', 'a'])
})

const renderTab = (dispatch = vi.fn()) => {
  render(<LeadsTab leads={list} search="" now={now} onEdit={() => {}} onClearPreset={() => {}} dispatch={dispatch} onQuickAdd={() => {}} onImport={() => {}} />)
  return dispatch
}

test('choosing Meeting Scheduled asks for a time, then saves status and time', async () => {
  const dispatch = renderTab()
  const row = screen.getByText('Periyar Logistics').closest('tr')!
  await userEvent.selectOptions(within(row).getByRole('combobox', { name: /outreach/i }), 'Meeting Scheduled')
  expect(dispatch).not.toHaveBeenCalled()
  const dialog = screen.getByRole('dialog', { name: /schedule meeting/i })
  await userEvent.type(within(dialog).getByLabelText(/meeting date/i), '2026-12-12T11:00')
  await userEvent.click(within(dialog).getByRole('button', { name: /save/i }))
  expect(dispatch).toHaveBeenCalledWith({ type: 'update', feed: 'leads', id: 'a', patch: { outreachStatus: 'Meeting Scheduled', meetingAt: '2026-12-12T05:30:00.000Z' } })
})

test('cancelling the meeting prompt changes nothing', async () => {
  const dispatch = renderTab()
  const row = screen.getByText('Periyar Logistics').closest('tr')!
  await userEvent.selectOptions(within(row).getByRole('combobox', { name: /outreach/i }), 'Meeting Scheduled')
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /cancel/i }))
  expect(dispatch).not.toHaveBeenCalled()
  expect(within(row).getByRole('combobox', { name: /outreach/i })).toHaveValue('Not Contacted')
})

test('other statuses save straight away', async () => {
  const dispatch = renderTab()
  const row = screen.getByText('Periyar Logistics').closest('tr')!
  await userEvent.selectOptions(within(row).getByRole('combobox', { name: /outreach/i }), 'Contacted')
  expect(dispatch).toHaveBeenCalledWith({ type: 'update', feed: 'leads', id: 'a', patch: { outreachStatus: 'Contacted' } })
})
