import { useEffect, useId, useState, type FormEvent } from 'react'
import { FileText, Building2, CalendarDays, Trash2 } from 'lucide-react'
import { newId, type Feed, type AnyRecord, type Lead, type Tender } from '../types'
import type { Action } from '../state/store'
import { normalizeRow } from '../lib/import/normalize'
import { newRecordDefaults } from '../lib/import/merge'
import { toIstInput } from '../lib/dates'
import { dpiitStatus, signalOf } from '../lib/labels'
import { FIELDS, humanReason, type Field } from './fields'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { cx } from './ui/cx'

const FEED_META: Record<Feed, { label: string; icon: typeof FileText }> = {
  tenders: { label: 'Tender', icon: FileText },
  leads: { label: 'Lead', icon: Building2 },
  events: { label: 'Event', icon: CalendarDays },
}

export type FormMode = { kind: 'add'; feed?: Feed } | { kind: 'edit'; feed: Feed; record: AnyRecord }
type Values = Record<string, string | boolean>

function toValues(feed: Feed, rec?: AnyRecord): Values {
  const r = (rec ?? newRecordDefaults(feed)) as unknown as Record<string, unknown>
  const v: Values = {}
  for (const f of FIELDS[feed]) {
    const x = r[f.name]
    if (f.type === 'bool') v[f.name] = x === true
    else if (f.type === 'dpiit') {
      const known = rec ? dpiitStatus(rec as Tender) : 'Not confirmed'
      v[f.name] = known === 'Not confirmed' ? '' : known
    } else if (f.name === 'signalType' && rec) v[f.name] = signalOf(rec as Lead)
    else if (x === undefined || x === null) v[f.name] = ''
    else if (f.type === 'datetime') v[f.name] = toIstInput(String(x))
    else v[f.name] = String(x)
  }
  return v
}

const INPUT: Partial<Record<Field['type'], { type: string; inputMode?: 'decimal' | 'numeric'; autoComplete?: string }>> = {
  datetime: { type: 'datetime-local' },
  number: { type: 'number', inputMode: 'numeric' },
  money: { type: 'text', inputMode: 'decimal' },
  email: { type: 'email' },
  tel: { type: 'tel' },
  url: { type: 'url' },
}

export function RecordForm({ open, mode, onClose, dispatch }: { open: boolean; mode: FormMode; onClose: () => void; dispatch: (a: Action) => void }) {
  const [feed, setFeed] = useState<Feed>(mode.feed ?? 'tenders')
  // One draft per record type, so switching type and back loses nothing.
  const [start] = useState<Record<Feed, Values>>(() => {
    const draft = (f: Feed) => toValues(f, mode.kind === 'edit' && mode.feed === f ? mode.record : undefined)
    return { tenders: draft('tenders'), leads: draft('leads'), events: draft('events') }
  })
  const [drafts, setDrafts] = useState(start)
  const values = drafts[feed]
  const [error, setError] = useState<{ field: string; message: string } | null>(null)
  const [confirm, setConfirm] = useState<'delete' | 'discard' | null>(null)
  const uid = useId()

  useEffect(() => {
    if (error) document.getElementById(`${uid}-${error.field}`)?.focus()
  }, [error, uid])

  const switchFeed = (f: Feed) => {
    setFeed(f)
    setError(null)
  }
  // Escape, the cross and a click outside are easy to hit by accident. Cancel is deliberate.
  const dismiss = () => (JSON.stringify(drafts) === JSON.stringify(start) ? onClose() : setConfirm('discard'))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const res = normalizeRow(feed, values, 0)
    if (!res.ok) {
      setError({ field: res.reason.split(' ')[0], message: humanReason(feed, res.reason) })
      return
    }
    const now = new Date().toISOString()
    // Choosing Yes or No here is your own answer, so it outranks what the daily search couldn't tell.
    const dpiit = feed === 'tenders' ? { dpiitConfirmed: values.dpiitExemption ? true : undefined } : {}
    if (mode.kind === 'add') {
      dispatch({ type: 'add', feed, record: { ...newRecordDefaults(feed), ...res.record, ...dpiit, id: newId(), createdAt: now, updatedAt: now, source: 'manual' } as AnyRecord })
    } else {
      const patch: Record<string, unknown> = { ...res.record, ...dpiit }
      for (const f of FIELDS[feed]) if (!(f.name in patch) && f.type !== 'bool') patch[f.name] = f.type === 'money' ? null : undefined
      dispatch({ type: 'update', feed, id: mode.record.id, patch })
    }
    onClose()
  }

  const noun = FEED_META[feed].label.toLowerCase()
  const inputCls = (name: string) =>
    cx(
      'mt-1 block w-full rounded-lg border bg-ink-950 px-2.5 py-1.5 text-sm text-ink-100 placeholder:text-ink-500 [color-scheme:dark]',
      error?.field === name ? 'border-rose-500/70 focus:border-rose-400' : 'border-ink-700/80 focus:border-gold-400/60',
    )

  return (
    <>
      <Modal
        open={open && !confirm}
        onClose={dismiss}
        title={mode.kind === 'add' ? 'Quick add' : `Edit ${noun}`}
        size="lg"
        footer={
          <>
            {mode.kind === 'edit' && (
              <Button variant="ghost" className="mr-auto text-rose-300 hover:bg-rose-500/10 hover:text-rose-200" onClick={() => setConfirm('delete')}>
                <Trash2 aria-hidden className="size-4" />Delete
              </Button>
            )}
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" type="submit" form={`${uid}-form`}>Save {noun}</Button>
          </>
        }
      >
        {mode.kind === 'add' && (
          <div role="radiogroup" aria-label="Record type" className="mb-4 inline-flex rounded-lg border border-ink-800 bg-ink-950 p-0.5">
            {(Object.keys(FEED_META) as Feed[]).map((f) => {
              const { label, icon: Icon } = FEED_META[f]
              return (
                <label key={f} className={cx('tap flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-sm has-focus-visible:outline-2 has-focus-visible:outline-gold-400', feed === f ? 'bg-ink-800 text-ink-50' : 'text-ink-400 hover:text-ink-200')}>
                  <input type="radio" name={`${uid}-feed`} className="sr-only" checked={feed === f} onChange={() => switchFeed(f)} />
                  <Icon aria-hidden className="size-3.5" />{label}
                </label>
              )
            })}
          </div>
        )}
        <form id={`${uid}-form`} onSubmit={submit} noValidate className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          {FIELDS[feed].map((f) => {
            const id = `${uid}-${f.name}`
            const errId = `${id}-err`
            const invalid = error?.field === f.name
            const common = { id, 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? errId : undefined }
            const set = (v: string | boolean) => setDrafts((cur) => ({ ...cur, [feed]: { ...cur[feed], [f.name]: v } }))
            if (f.type === 'bool') {
              return (
                <label key={f.name} htmlFor={id} className="tap flex items-center gap-2 self-end pb-1.5 text-sm text-ink-300">
                  <input {...common} type="checkbox" checked={values[f.name] === true} onChange={(e) => set(e.target.checked)} className="size-4 accent-gold-400" />
                  {f.label}
                </label>
              )
            }
            return (
              <div key={f.name} className={cx('min-w-0', f.wide && 'sm:col-span-2')}>
                <label htmlFor={id} className={cx('text-xs font-medium text-ink-400', f.required && "after:ml-0.5 after:text-gold-400 after:content-['*']")}>
                  {f.label}
                </label>
                {f.type === 'dpiit' ? (
                  <select {...common} value={String(values[f.name])} onChange={(e) => set(e.target.value)} className={inputCls(f.name)}>
                    <option value="">Not confirmed</option>
                    <option>Yes</option>
                    <option>No</option>
                  </select>
                ) : f.type === 'select' ? (
                  <select {...common} value={String(values[f.name])} onChange={(e) => set(e.target.value)} className={inputCls(f.name)}>
                    {(f.required || !values[f.name]) && <option value="">Select…</option>}
                    {f.options!.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea {...common} rows={3} value={String(values[f.name])} onChange={(e) => set(e.target.value)} className={inputCls(f.name)} />
                ) : (
                  <input
                    {...common}
                    {...(INPUT[f.type] ?? { type: 'text' })}
                    autoComplete="off"
                    required={f.required}
                    min={f.type === 'number' ? 0 : undefined}
                    max={f.type === 'number' ? 100 : undefined}
                    placeholder={f.placeholder}
                    value={String(values[f.name])}
                    onChange={(e) => set(e.target.value)}
                    className={inputCls(f.name)}
                  />
                )}
                {invalid && <p id={errId} role="alert" className="mt-1 text-xs text-rose-300">{error!.message}</p>}
              </div>
            )
          })}
        </form>
      </Modal>
      <ConfirmDialog
        open={confirm === 'discard'}
        title="Discard what you typed?"
        message={mode.kind === 'add' ? "This record hasn't been saved." : "Your changes to this record haven't been saved."}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onCancel={() => setConfirm(null)}
        onConfirm={onClose}
      />
      {mode.kind === 'edit' && (
        <ConfirmDialog
          open={confirm === 'delete'}
          title={`Delete this ${noun}?`}
          message="It will be removed from the dashboard, and future imports won't add it back."
          confirmLabel={`Delete ${noun}`}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            dispatch({ type: 'remove', feed, id: mode.record.id })
            onClose()
          }}
        />
      )}
    </>
  )
}
