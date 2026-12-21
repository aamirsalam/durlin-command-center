import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadStore, saveStore } from './lib/storage'
import { buildSampleData } from './test/sampleData'
import type { Store } from './types'

const sync = vi.hoisted(() => ({
  status: 'signed-out', error: undefined, email: undefined, found: 0, unread: [], inboxError: false,
  signIn: vi.fn(), signInWithPassword: vi.fn(), setPassword: vi.fn(async () => undefined), signOut: vi.fn(), retry: vi.fn(), discardUnread: vi.fn(),
}) as Record<string, unknown>)
vi.mock('./state/useCloudSync', () => ({ useCloudSync: () => sync }))
const { default: App } = await import('./App')

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  Object.assign(sync, { email: undefined, unread: [], signOut: vi.fn(), setPassword: vi.fn(async () => undefined), discardUnread: vi.fn() })
})
const menu = async (name: RegExp) => {
  await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
  await userEvent.click(screen.getByRole('menuitem', { name }))
}
const saved = () => loadStore(localStorage, new Date()).store
/** The test records, saved as your own: sample records are dropped on load. */
const seed = () => {
  const s = buildSampleData(new Date())
  const own = <T extends { source: string }>(l: T[]) => l.map((x) => ({ ...x, source: 'manual' }))
  saveStore(localStorage, { ...s, tenders: own(s.tenders), leads: own(s.leads), events: own(s.events) } as Store)
}

test('clear all asks first, then empties the dashboard', async () => {
  seed()
  render(<App />)
  await menu(/clear all data/i)
  expect(screen.getByRole('dialog')).toHaveTextContent('in this browser')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('tab', { name: /tenders/i })).not.toHaveTextContent(/Tenders0/)
  await menu(/clear all data/i)
  await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
  expect(saved().tenders).toEqual([])
})

test('signed in, the warning says every device is affected, and you can sign out', async () => {
  sync.email = 'me@example.com'
  render(<App />)
  await menu(/clear all data/i)
  expect(screen.getByRole('dialog')).toHaveTextContent('on all your signed-in devices')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await menu(/sign out/i)
  expect(sync.signOut).toHaveBeenCalled()
})

test('signed in, you can set a password for signing in on the phone app', async () => {
  sync.email = 'me@example.com'
  render(<App />)
  await menu(/set password/i)
  await userEvent.type(screen.getByLabelText('New password'), 'longenough1')
  await userEvent.type(screen.getByLabelText('Type it again'), 'longenough2')
  await userEvent.click(screen.getByRole('button', { name: 'Save password' }))
  expect(screen.getByRole('alert')).toHaveTextContent(/don't match/)
  expect(sync.setPassword).not.toHaveBeenCalled()
  await userEvent.clear(screen.getByLabelText('Type it again'))
  await userEvent.type(screen.getByLabelText('Type it again'), 'longenough1')
  await userEvent.click(screen.getByRole('button', { name: 'Save password' }))
  expect(sync.setPassword).toHaveBeenCalledWith('longenough1')
  expect(await screen.findByText(/password saved/i)).toBeInTheDocument()
})

test('a new browser starts empty, with no sample data to load', async () => {
  render(<App />)
  expect(screen.getByRole('tab', { name: /tenders/i })).toHaveTextContent(/Tenders\s*0/)
  await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
  expect(screen.queryByRole('menuitem', { name: /sample/i })).not.toBeInTheDocument()
})

test('the menu and the tabs work from the keyboard', async () => {
  render(<App />)
  const trigger = screen.getByRole('button', { name: 'More actions' })
  trigger.focus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getAllByRole('menuitem')[0]).toHaveFocus()
  await userEvent.keyboard('{End}')
  expect(screen.getByRole('menuitem', { name: /clear all/i })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(trigger).toHaveFocus()
  screen.getByRole('tab', { name: /tenders/i }).focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(screen.getByRole('tab', { name: /leads/i })).toHaveFocus()
  expect(screen.getByRole('tabpanel', { name: /leads/i })).toBeInTheDocument()
})

test('a KPI card opens exactly the list it counted, whatever was filtered before', async () => {
  window.history.replaceState(null, '', '/?portal=KSUM&status=Passed')
  seed()
  render(<App />)
  const card = screen.getByRole('button', { name: /Active tenders/ })
  const count = Number(card.querySelector('.kpi-figure .sr-only')!.textContent)
  await userEvent.click(card)
  expect(screen.getAllByRole('row')).toHaveLength(count + 1)
})

test('a row opens its details, and Edit opens the form', async () => {
  seed()
  render(<App />)
  const title = saved().tenders[0].title
  await userEvent.click(screen.getByRole('button', { name: title }))
  await userEvent.click(within(screen.getByRole('dialog', { name: title })).getByRole('button', { name: 'Edit' }))
  expect(screen.getByRole('dialog', { name: 'Edit tender' })).toBeInTheDocument()
})

test('unreadable daily-search items are counted and can be discarded', async () => {
  sync.unread = [{ id: 1, label: 'Half a tender', reason: 'deadline is required' }]
  render(<App />)
  expect(screen.getByText(/1 item from the daily search couldn't be read/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
  expect(sync.discardUnread).toHaveBeenCalled()
})

test('two copies of one event: a note offers a review, and keeping one merges them', async () => {
  const copy = (id: string, name: string, date: string) => ({
    id, createdAt: '2026-12-15T00:00:00.000Z', updatedAt: '2026-12-15T00:00:00.000Z', source: 'auto', name, date,
    location: 'Trivandrum', targetAudience: 'Startups', url: 'https://e.example/tour', checklist: [], attending: false,
  })
  const twice = () => saveStore(localStorage, { version: 1, tenders: [], leads: [], events: [copy('e1', 'KSUM Innovation Tour (Trivandrum edition)', '2026-12-18T18:30:00.000Z'), copy('e2', 'KSUM Innovation Tour 2026, Trivandrum session', '2026-12-19T05:30:00.000Z')], deleted: [] } as Store)
  twice()
  const { unmount } = render(<App />)
  await userEvent.click(within(screen.getByText(/1 possible duplicate/i).closest('[role=status]')!).getByRole('button', { name: 'Review' }))
  await userEvent.click(within(screen.getByRole('group', { name: /event/i })).getAllByRole('button', { name: /keep this one/i })[1])
  expect(saved().events.map((e) => e.id)).toEqual(['e2'])
  expect(screen.getByRole('dialog')).toHaveTextContent(/no possible duplicates/i)
  unmount()

  // "Not the same" is remembered, and the menu still opens the check.
  localStorage.clear()
  twice()
  render(<App />)
  await menu(/find duplicates/i)
  await userEvent.click(screen.getByRole('button', { name: /not the same/i }))
  await userEvent.click(screen.getByRole('button', { name: 'Done' }))
  expect(screen.queryByText(/possible duplicate/i)).not.toBeInTheDocument()
  expect(saved().events).toHaveLength(2)
})
