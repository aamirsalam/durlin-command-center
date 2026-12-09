import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ImportDialog } from './ImportDialog'
import { emptyStore } from '../lib/storage'
import type { Store } from '../types'

const csv = (name: string, text: string) => new File([text], name, { type: 'text/csv' })
const tendersCsv = 'title,authority,portal,domain,deadline,referenceNo\nAMS portal,KSITM,GeM,BI Dashboards,20/12/2026,GEM/1\nBroken,,GeM,BI Dashboards,20/12/2026,\nGone,KSEB,GeM,BI Dashboards,20/12/2026,GEM/9\n'

const setup = (store: Store = emptyStore()) => {
  const dispatch = vi.fn()
  const onClose = vi.fn()
  render(<ImportDialog open onClose={onClose} store={store} dispatch={dispatch} />)
  return { dispatch, onClose }
}

test('shows per-feed preview with invalid reasons and deleted skips', async () => {
  setup({ ...emptyStore(), deleted: ['tenders:ref:gem/9'] })
  await userEvent.upload(screen.getByLabelText(/choose files/i), csv('t.csv', tendersCsv))
  expect(await screen.findByText(/1 new, 0 updated, 0 unchanged, 2 skipped/)).toBeInTheDocument()
  await userEvent.click(screen.getByText(/show skipped rows/i))
  expect(screen.getByText(/row 3: issuing authority is required/i)).toBeInTheDocument()
  expect(screen.getByText(/1 deleted earlier/i)).toBeInTheDocument()
})

test('asks which feed when headers are not recognised', async () => {
  setup()
  await userEvent.upload(screen.getByLabelText(/choose files/i), csv('mystery.csv', 'company name,town\nA,Kochi\n'))
  const picker = await screen.findByRole('combobox', { name: /which feed is mystery\.csv/i })
  expect(screen.queryByText(/ new, /)).not.toBeInTheDocument()
  await userEvent.selectOptions(picker, 'leads')
  expect(await screen.findByText(/ new, /)).toBeInTheDocument()
})

test('cancel saves nothing', async () => {
  const { dispatch, onClose } = setup()
  await userEvent.upload(screen.getByLabelText(/choose files/i), csv('t.csv', tendersCsv))
  await screen.findByText(/ new, /)
  await userEvent.click(screen.getByRole('button', { name: /cancel/i }))
  expect(dispatch).not.toHaveBeenCalled()
  expect(onClose).toHaveBeenCalled()
})

test('confirm dispatches one replace with the merged store', async () => {
  const { dispatch } = setup()
  await userEvent.upload(screen.getByLabelText(/choose files/i), csv('t.csv', tendersCsv))
  await screen.findByText(/ new, /)
  await userEvent.click(screen.getByRole('button', { name: /^import 2 records/i }))
  expect(dispatch).toHaveBeenCalledTimes(1)
  const action = dispatch.mock.calls[0][0]
  expect(action.type).toBe('replace')
  expect(action.store.tenders.map((t: { title: string }) => t.title)).toEqual(['AMS portal', 'Gone'])
})

test('offers template downloads', () => {
  setup()
  expect(screen.getByRole('button', { name: /tenders\.csv/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /example\.json/i })).toBeInTheDocument()
})
