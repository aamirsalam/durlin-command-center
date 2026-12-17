import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SyncControl } from './SyncControl'
import type { CloudSync } from '../state/useCloudSync'

const signedOut = (over: Partial<CloudSync> = {}) => ({
  status: 'signed-out', error: undefined, email: undefined, found: 0, unread: [], inboxError: false,
  signIn: vi.fn(async () => undefined), signInWithPassword: vi.fn(async () => undefined), setPassword: vi.fn(async () => undefined),
  signOut: vi.fn(), retry: vi.fn(), discardUnread: vi.fn(), ...over,
}) as unknown as CloudSync

const open = async (sync: CloudSync) => {
  render(<SyncControl sync={sync} />)
  await userEvent.click(screen.getByRole('button', { name: /sign in to sync/i }))
  await userEvent.type(screen.getByLabelText('Email'), ' me@example.com ')
}

// A home-screen app on iPhone keeps its own storage, so a link opened in Safari never signs it in.
test('signs in with email and password, inside the app', async () => {
  const sync = signedOut()
  await open(sync)
  await userEvent.type(screen.getByLabelText('Password'), 'pass word 1')
  await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
  expect(sync.signInWithPassword).toHaveBeenCalledWith('me@example.com', 'pass word 1')
  expect(sync.signIn).not.toHaveBeenCalled()
})

test('shows why a password was refused and lets you try again', async () => {
  const sync = signedOut({ signInWithPassword: vi.fn(async () => 'Wrong email or password.') })
  await open(sync)
  await userEvent.type(screen.getByLabelText('Password'), 'nope')
  await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password.')
  expect(screen.getByLabelText('Password')).toBeEnabled()
})

test('still emails a sign-in link, without a password', async () => {
  const sync = signedOut()
  await open(sync)
  await userEvent.click(screen.getByRole('button', { name: /email me a sign-in link/i }))
  expect(sync.signIn).toHaveBeenCalledWith('me@example.com')
  expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument()
  expect(screen.queryByLabelText(/code/i)).not.toBeInTheDocument()
})
