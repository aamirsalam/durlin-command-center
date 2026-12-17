import { useState, type FormEvent, type MouseEvent } from 'react'
import { Cloud, CloudAlert, CloudCheck, LoaderCircle } from 'lucide-react'
import type { CloudSync } from '../state/useCloudSync'
import { Button } from './ui/Button'
import { Modal } from './ui/Modal'

const STATE = {
  loading: { Icon: LoaderCircle, label: 'Loading', tone: 'text-ink-400', spin: true },
  saving: { Icon: LoaderCircle, label: 'Saving', tone: 'text-ink-400', spin: true },
  synced: { Icon: CloudCheck, label: 'Synced', tone: 'text-sea-300', spin: false },
} as const

export function SyncControl({ sync }: { sync: CloudSync }) {
  const [open, setOpen] = useState(false)
  if (sync.status === 'off') return null

  if (sync.status === 'signed-out') {
    return (
      <>
        <Button onClick={() => setOpen(true)}><Cloud aria-hidden className="size-4" />Sign in to sync</Button>
        {open && <SignInDialog onClose={() => setOpen(false)} sync={sync} />}
      </>
    )
  }

  if (sync.status === 'error') {
    return (
      <Button onClick={sync.retry} title={`${sync.error}. Click to try again.`} className="text-rose-300">
        <CloudAlert aria-hidden className="size-4" />Sync failed, retry
      </Button>
    )
  }

  const { Icon, label, tone, spin } = STATE[sync.status]
  return (
    <span role="status" title={sync.email ? `Signed in as ${sync.email}` : undefined} className={`inline-flex shrink-0 items-center gap-1.5 px-1 text-xs ${tone}`}>
      <Icon aria-hidden className={`size-4 ${spin ? 'motion-safe:animate-spin' : ''}`} />
      {label}
      {sync.found > 0 && <span className="text-ink-300">, {sync.found} new from daily search</span>}
    </span>
  )
}

const inputClass = 'mt-1 block w-full rounded-lg border border-ink-700/80 bg-ink-950 px-2.5 py-1.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-gold-400/60'
const ErrorText = ({ error }: { error?: string }) => error ? <p id="signin-error" role="alert" className="text-xs text-rose-300">{error}</p> : null

/** Runs one step of a form, keeping its busy and error state. */
function useStep() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const run = async (step: () => Promise<string | undefined>, done?: () => void) => {
    setBusy(true)
    setError(undefined)
    const err = await step()
    setBusy(false)
    if (err) setError(err)
    else done?.()
  }
  return { busy, error, setError, run }
}

function SignInDialog({ onClose, sync }: { onClose: () => void; sync: CloudSync }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sent, setSent] = useState(false)
  const { busy, error, run } = useStep()
  const describedBy = error ? 'signin-error' : undefined

  // Signing in changes the status, which closes this dialog.
  const signIn = (e: FormEvent) => {
    e.preventDefault()
    void run(() => sync.signInWithPassword(email.trim(), password))
  }
  const sendLink = (e: MouseEvent<HTMLButtonElement>) => {
    const form = e.currentTarget.form
    if (form && !form.querySelector<HTMLInputElement>('input[type=email]')!.reportValidity()) return
    void run(() => sync.signIn(email.trim()), () => setSent(true))
  }

  return (
    <Modal open onClose={onClose} title="Sign in to sync" size="sm">
      {sent ? (
        <div className="space-y-3 text-sm text-ink-300">
          <p>Check your inbox at <span className="text-ink-100">{email.trim()}</span> for a sign-in link.</p>
          <p className="text-ink-400">Open the link in this browser. On an iPhone home-screen app the link opens Safari instead, so sign in there with your password.</p>
          <div className="flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
        </div>
      ) : (
        <form onSubmit={signIn} className="space-y-3">
          <label className="block text-xs font-medium text-ink-300">
            Email
            <input data-autofocus type="email" required autoComplete="email" spellCheck={false} value={email}
              onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby={describedBy}
              className={inputClass} placeholder="you@company.com" />
          </label>
          <label className="block text-xs font-medium text-ink-300">
            Password
            <input type="password" required autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} aria-invalid={!!error} aria-describedby={describedBy}
              className={inputClass} />
          </label>
          <ErrorText error={error} />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button onClick={sendLink} disabled={busy} className="mr-auto">Email me a sign-in link</Button>
            <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
          </div>
          <p className="text-xs text-ink-500">No password yet? Use the link, then set one in the ⋯ menu.</p>
        </form>
      )}
    </Modal>
  )
}

/** Lets a signed-in user add a password, so the iPhone home-screen app can sign in without the emailed link. */
export function SetPasswordDialog({ onClose, sync }: { onClose: () => void; sync: CloudSync }) {
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [saved, setSaved] = useState(false)
  const { busy, error, setError, run } = useStep()
  const describedBy = error ? 'signin-error' : undefined

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (password !== again) return setError("The two passwords don't match.")
    void run(() => sync.setPassword(password), () => setSaved(true))
  }

  return (
    <Modal open onClose={onClose} title="Set password" size="sm">
      {saved ? (
        <div className="space-y-3 text-sm text-ink-300">
          <p>Password saved. On your phone, open the app, tap Sign in to sync, and use {sync.email} with this password.</p>
          <div className="flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
        </div>
      ) : (
        <form onSubmit={save} className="space-y-3">
          <p className="text-sm text-ink-400">For signing in where the emailed link can't reach, such as the app on your iPhone home screen.</p>
          <label className="block text-xs font-medium text-ink-300">
            New password
            <input data-autofocus type="password" required minLength={8} autoComplete="new-password" value={password}
              onChange={(e) => setPassword(e.target.value)} aria-invalid={!!error} aria-describedby={describedBy} className={inputClass} />
          </label>
          <label className="block text-xs font-medium text-ink-300">
            Type it again
            <input type="password" required minLength={8} autoComplete="new-password" value={again}
              onChange={(e) => setAgain(e.target.value)} aria-invalid={!!error} aria-describedby={describedBy} className={inputClass} />
          </label>
          <p className="text-xs text-ink-500">At least 8 characters.</p>
          <ErrorText error={error} />
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
