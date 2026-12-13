import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { filterTenders, sortTenders, TendersTab, NO_TENDER_FILTERS } from './TendersTab'
import type { Tender } from '../../types'

const now = new Date('2026-12-10T00:00:00Z')
const day = (n: number) => new Date(now.getTime() + n * 86400_000).toISOString()
let n = 0
const t = (over: Partial<Tender>): Tender => ({
  id: `t${++n}`, createdAt: '', updatedAt: '', source: 'sample', title: `Tender ${n}`, authority: 'KSITM', portal: 'GeM',
  domain: 'BI Dashboards', estimatedValue: null, deadline: day(10), dpiitExemption: false, primeContractorMatch: false, status: 'New', ...over,
})

const list = [
  t({ id: 'a', portal: 'CPPP', deadline: day(3), primeContractorMatch: true }),
  t({ id: 'b', portal: 'GeM', status: 'Subcontracting Outreach', deadline: day(20), dpiitExemption: true }),
  t({ id: 'c', portal: 'GeM', status: 'Passed', deadline: day(2) }),
  t({ id: 'd', portal: 'KSUM', deadline: day(-1), title: 'Water analytics', authority: 'Kerala Water Authority' }),
]
const ids = (ts: Tender[]) => ts.map((x) => x.id)
const f = (o: Partial<typeof NO_TENDER_FILTERS>) => ({ ...NO_TENDER_FILTERS, ...o })

test('filters by portal, status, prime match and DPIIT', () => {
  expect(ids(filterTenders(list, f({ portals: ['GeM'] }), '', undefined, now))).toEqual(['b', 'c'])
  expect(ids(filterTenders(list, f({ statuses: ['Passed', 'Subcontracting Outreach'] }), '', undefined, now))).toEqual(['b', 'c'])
  expect(ids(filterTenders(list, f({ primeOnly: true }), '', undefined, now))).toEqual(['a'])
  expect(ids(filterTenders(list, f({ dpiitOnly: true }), '', undefined, now))).toEqual(['b'])
})

test('presets match the KPI definitions', () => {
  expect(ids(filterTenders(list, f({}), '', 'deadlinesUnder7d', now))).toEqual(['a'])
  expect(ids(filterTenders(list, f({}), '', 'active', now))).toEqual(['a', 'b'])
  expect(ids(filterTenders(list, f({}), '', 'pitches', now))).toEqual(['b'])
})

test('search matches title or authority, case-insensitive', () => {
  expect(ids(filterTenders(list, f({}), 'WATER', undefined, now))).toEqual(['d'])
  expect(ids(filterTenders(list, f({}), 'kerala water', undefined, now))).toEqual(['d'])
})

test('sorts by deadline ascending with closed tenders last', () => {
  expect(ids(sortTenders(list, now))).toEqual(['c', 'a', 'b', 'd'])
})

test('changing a row status dispatches an update', async () => {
  const dispatch = vi.fn()
  render(<TendersTab tenders={list} search="" now={now} onEdit={() => {}} onClearPreset={() => {}} dispatch={dispatch} onQuickAdd={() => {}} onImport={() => {}} />)
  const row = screen.getByText('Tender 1').closest('tr')!
  await userEvent.selectOptions(within(row).getByRole('combobox', { name: /status/i }), 'Bidding')
  expect(dispatch).toHaveBeenCalledWith({ type: 'update', feed: 'tenders', id: 'a', patch: { status: 'Bidding' } })
})

test('empty state offers Quick Add and Import', () => {
  render(<TendersTab tenders={[]} search="" now={now} onEdit={() => {}} onClearPreset={() => {}} dispatch={() => {}} onQuickAdd={() => {}} onImport={() => {}} />)
  expect(screen.getByRole('button', { name: /quick add/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /import/i })).toBeInTheDocument()
})

test('a tender from the daily search is tagged and links to its source', () => {
  const auto = t({ id: 'z', title: 'Cloud hosting', source: 'auto', url: 'https://etenders.kerala.gov.in/x' })
  render(<TendersTab tenders={[auto]} search="" now={now} onEdit={() => {}} onClearPreset={() => {}} dispatch={() => {}} onQuickAdd={() => {}} onImport={() => {}} />)
  expect(screen.getByText('Auto-found')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Source for Cloud hosting' })).toHaveAttribute('href', 'https://etenders.kerala.gov.in/x')
})
