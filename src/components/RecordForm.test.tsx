import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecordForm } from './RecordForm'
import type { Tender } from '../types'

const setup = (mode: Parameters<typeof RecordForm>[0]['mode']) => {
  const dispatch = vi.fn()
  const onClose = vi.fn()
  render(<RecordForm open mode={mode} onClose={onClose} dispatch={dispatch} />)
  return { dispatch, onClose }
}

async function fillTender(over: Record<string, string> = {}) {
  const v = { 'Tender title': 'AMS for e-District', 'Issuing authority': 'KSITM', Deadline: '2026-12-20T15:00', ...over }
  for (const [label, value] of Object.entries(v)) if (value) await userEvent.type(screen.getByLabelText(label, { exact: false }), value)
  await userEvent.selectOptions(screen.getByLabelText('Portal'), 'GeM')
  await userEvent.selectOptions(screen.getByLabelText('Domain'), 'BI Dashboards')
}

test('record type switches the field set', async () => {
  setup({ kind: 'add' })
  expect(screen.getByLabelText(/tender title/i)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: 'Lead' }))
  expect(screen.getByLabelText(/company name/i)).toBeInTheDocument()
  expect(screen.queryByLabelText(/tender title/i)).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: 'Event' }))
  expect(screen.getByLabelText(/event name/i)).toBeInTheDocument()
})

test('missing required field shows an inline error and saves nothing', async () => {
  const { dispatch } = setup({ kind: 'add', feed: 'tenders' })
  await fillTender({ 'Issuing authority': '' })
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  expect(dispatch).not.toHaveBeenCalled()
  expect(screen.getByLabelText(/issuing authority/i)).toHaveAccessibleDescription(/required/i)
})

test('Indian-format value is saved as INR with defaults for a new tender', async () => {
  const { dispatch, onClose } = setup({ kind: 'add', feed: 'tenders' })
  await fillTender()
  await userEvent.type(screen.getByLabelText(/estimated value/i), '₹45,00,000')
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  expect(dispatch).toHaveBeenCalledTimes(1)
  const { type, feed, record } = dispatch.mock.calls[0][0]
  expect([type, feed]).toEqual(['add', 'tenders'])
  expect(record).toMatchObject({ estimatedValue: 4500000, source: 'manual', status: 'New', deadline: '2026-12-20T09:30:00.000Z' })
  expect(record.dpiitExemption).toBeUndefined()
  expect(record.id).toBeTruthy()
  expect(onClose).toHaveBeenCalled()
})

test('garbage value is a validation error', async () => {
  const { dispatch } = setup({ kind: 'add', feed: 'tenders' })
  await fillTender()
  await userEvent.type(screen.getByLabelText(/estimated value/i), 'abc')
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  expect(dispatch).not.toHaveBeenCalled()
  expect(screen.getByLabelText(/estimated value/i)).toHaveAccessibleDescription(/INR/)
})

test('new event gets the default checklist', async () => {
  const { dispatch } = setup({ kind: 'add', feed: 'events' })
  await userEvent.type(screen.getByLabelText(/event name/i), 'TiE Breakfast')
  await userEvent.type(screen.getByLabelText(/^date/i), '2026-12-20T08:00')
  await userEvent.type(screen.getByLabelText(/location/i), 'Kochi')
  await userEvent.type(screen.getByLabelText(/target audience/i), 'CIOs')
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  expect(dispatch.mock.calls[0][0].record.checklist).toHaveLength(5)
})

const existing: Tender = {
  id: 't1', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', source: 'import',
  title: 'Old title', authority: 'KSEB', portal: 'CPPP', domain: 'AI Automation', estimatedValue: 4500000,
  deadline: '2026-12-20T09:30:00.000Z', dpiitExemption: true, primeContractorMatch: false, primeContractors: 'Keltron', status: 'Bidding',
}

test('edit mode pre-fills and dispatches an update, clearing emptied fields', async () => {
  const { dispatch } = setup({ kind: 'edit', feed: 'tenders', record: existing })
  expect(screen.getByLabelText(/tender title/i)).toHaveValue('Old title')
  expect(screen.getByLabelText(/deadline/i)).toHaveValue('2026-12-20T15:00')
  await userEvent.clear(screen.getByLabelText(/tender title/i))
  await userEvent.type(screen.getByLabelText(/tender title/i), 'New title')
  await userEvent.clear(screen.getByLabelText(/likely prime contractors/i))
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  const a = dispatch.mock.calls[0][0]
  expect(a).toMatchObject({ type: 'update', feed: 'tenders', id: 't1', patch: { title: 'New title', status: 'Bidding', estimatedValue: 4500000 } })
  expect('primeContractors' in a.patch && a.patch.primeContractors === undefined).toBe(true)
})

test('delete asks for confirmation', async () => {
  const { dispatch } = setup({ kind: 'edit', feed: 'tenders', record: existing })
  await userEvent.click(screen.getByRole('button', { name: /^delete/i }))
  expect(dispatch).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: /delete tender/i }))
  expect(dispatch).toHaveBeenCalledWith({ type: 'remove', feed: 'tenders', id: 't1' })
})

test('clearing estimated value in edit saves null, not undefined (I-1)', async () => {
  const { dispatch } = setup({ kind: 'edit', feed: 'tenders', record: existing })
  await userEvent.clear(screen.getByLabelText(/estimated value/i))
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  expect(dispatch.mock.calls[0][0].patch.estimatedValue).toBeNull()
})

test('a stray Escape asks before throwing away typed text', async () => {
  const { onClose } = setup({ kind: 'add', feed: 'tenders' })
  await userEvent.type(screen.getByLabelText(/tender title/i), 'Half typed')
  await userEvent.keyboard('{Escape}')
  expect(onClose).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(screen.getByLabelText(/tender title/i)).toHaveValue('Half typed')
  await userEvent.keyboard('{Escape}')
  await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
  expect(onClose).toHaveBeenCalled()
})

test('Cancel asks before throwing away typed text, and closes an untouched form', async () => {
  const { onClose } = setup({ kind: 'add', feed: 'tenders' })
  await userEvent.type(screen.getByLabelText(/tender title/i), 'Half typed')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
  expect(screen.getByLabelText(/tender title/i)).toHaveValue('Half typed')
  await userEvent.clear(screen.getByLabelText(/tender title/i))
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('an untouched form closes straight away', async () => {
  const { onClose } = setup({ kind: 'add', feed: 'tenders' })
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalled()
})

test('switching record type and back keeps what you typed', async () => {
  setup({ kind: 'add' })
  await userEvent.type(screen.getByLabelText(/tender title/i), 'Kept')
  await userEvent.click(screen.getByRole('radio', { name: 'Lead' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Tender' }))
  expect(screen.getByLabelText(/tender title/i)).toHaveValue('Kept')
})

test('focus starts in the form, and an error takes it to the field', async () => {
  setup({ kind: 'edit', feed: 'tenders', record: existing })
  expect(screen.getByLabelText(/tender title/i)).toHaveFocus()
  await userEvent.clear(screen.getByLabelText(/issuing authority/i))
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  expect(screen.getByLabelText(/issuing authority/i)).toHaveFocus()
  expect(screen.getByRole('alert')).toHaveTextContent(/required/i)
})

test('the exemption can be set to No or left unconfirmed', async () => {
  const auto = { ...existing, source: 'auto' as const, dpiitExemption: false }
  const { dispatch } = setup({ kind: 'edit', feed: 'tenders', record: auto })
  const pick = screen.getByLabelText(/startup exemption/i)
  expect(pick).toHaveDisplayValue('Not confirmed')
  await userEvent.selectOptions(pick, 'No')
  await userEvent.click(screen.getByRole('button', { name: /^save/i }))
  expect(dispatch.mock.calls[0][0].patch).toMatchObject({ dpiitExemption: false, dpiitConfirmed: true })
})
