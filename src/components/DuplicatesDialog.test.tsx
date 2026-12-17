import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DuplicatesDialog } from './DuplicatesDialog'
import { findDuplicates } from '../lib/import/merge'
import { emptyStore } from '../lib/storage'
import type { EventItem, Store } from '../types'

const event = (id: string, name: string, date: string, organizer?: string) => ({
  id, createdAt: '2026-12-15T00:00:00.000Z', updatedAt: '2026-12-15T00:00:00.000Z', source: 'auto', name, date, organizer,
  location: 'Trivandrum', targetAudience: 'Startups', url: 'https://e.example/tour', checklist: [], attending: false,
}) as EventItem
const store: Store = {
  ...emptyStore(),
  events: [
    event('e1', 'KSUM Innovation Tour (Trivandrum edition)', '2026-12-18T18:30:00.000Z'),
    event('e2', 'KSUM Innovation Tour 2026, Trivandrum session', '2026-12-19T05:30:00.000Z', 'KSUM'),
  ],
}

const setup = () => {
  const dispatch = vi.fn()
  const onNotSame = vi.fn()
  render(<DuplicatesDialog open onClose={vi.fn()} pairs={findDuplicates(store)} dispatch={dispatch} onNotSame={onNotSame} />)
  return { dispatch, onNotSame }
}

test('shows both copies with their dates, and merges into the one you keep', async () => {
  const { dispatch } = setup()
  const pair = screen.getByRole('group', { name: /event/i })
  expect(pair).toHaveTextContent('KSUM Innovation Tour (Trivandrum edition)')
  expect(pair).toHaveTextContent(/19 Dec 2026, 12:00 am/i)
  expect(pair).toHaveTextContent(/19 Dec 2026, 11:00 am/i)
  const keepFirst = within(pair).getAllByRole('button', { name: /keep this one/i })
  expect(keepFirst).toHaveLength(2)
  await userEvent.click(keepFirst[0])
  expect(dispatch).toHaveBeenCalledWith({ type: 'merge', feed: 'events', keepId: 'e2', dropId: 'e1' })
})

test('"Not the same" sets the pair aside without changing anything', async () => {
  const { dispatch, onNotSame } = setup()
  await userEvent.click(screen.getByRole('button', { name: /not the same/i }))
  expect(onNotSame).toHaveBeenCalledWith('e2|e1')
  expect(dispatch).not.toHaveBeenCalled()
})

test('with nothing to review it says so', () => {
  render(<DuplicatesDialog open onClose={vi.fn()} pairs={[]} dispatch={vi.fn()} onNotSame={vi.fn()} />)
  expect(screen.getByRole('dialog')).toHaveTextContent(/no possible duplicates/i)
})
