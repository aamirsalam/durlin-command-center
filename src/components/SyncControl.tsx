import { useState, type FormEvent } from 'react'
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
        {open && <SignInDialog onClose={() => setOpen(false)} signIn={sync.signIn} />}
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

function SignInDialog({ onClose, signIn }: { onClose: () => void; signIn: CloudSync['signIn'] }) {
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string>()
  const [sent, setSent] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSending(true)
    setError(undefined)
    const err = await signIn(email.trim())
    setSending(false)
    if (err) setError(err)
    else setSent(true)
  }

  return (
    <Modal open onClose={onClose} title="Sign in to sync" size="sm">
      {sent ? (
        <div className="space-y-3 text-sm text-ink-300">
          <p>Check your inbox at <span className="text-ink-100">{email.trim()}</span> for a sign-in link.</p>
          <p className="text-ink-400">Open the link in this browser. Your dashboard then saves to your account and appears on every device you sign in on.</p>
          <div className="flex justify-end"><Button variant="primary" onClick={onClose}>Done</Button></div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-ink-400">We'll email you a one-time link. No password needed.</p>
          <label className="block text-xs font-medium text-ink-300">
            Email
            <input
              data-autofocus
              type="email"
              required
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? 'signin-error' : undefined}
              className="mt-1 block w-full rounded-lg border border-ink-700/80 bg-ink-950 px-2.5 py-1.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-gold-400/60"
              placeholder="you@company.com"
            />
          </label>
          {error && <p id="signin-error" role="alert" className="text-xs text-rose-300">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={sending}>{sending ? 'Sending…' : 'Send sign-in link'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
