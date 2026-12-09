import { useId, useState, type FormEvent } from 'react'
import { FileText, Building2, CalendarDays, Trash2 } from 'lucide-react'
import {
  PORTALS, DOMAINS, TENDER_STATUSES, CITIES, SIGNAL_TYPES, OUTREACH_STATUSES, newId,
} from '../types'
import type { Feed, AnyRecord } from '../types'
import type { Action } from '../state/store'
import { normalizeRow } from '../lib/import/normalize'
import { newRecordDefaults } from '../lib/import/merge'
import { toIstInput } from '../lib/dates'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { cx } from './ui/cx'

type FieldType = 'text' | 'textarea' | 'select' | 'datetime' | 'bool' | 'number' | 'money'
type Field = { name: string; label: string; type: FieldType; options?: readonly string[]; required?: boolean; wide?: boolean; placeholder?: string }

const FIELDS: Record<Feed, Field[]> = {
  tenders: [
    { name: 'title', label: 'Tender title', type: 'text', required: true, wide: true },
    { name: 'authority', label: 'Issuing authority', type: 'text', required: true, wide: true },
    { name: 'portal', label: 'Portal', type: 'select', options: PORTALS, required: true },
    { name: 'domain', label: 'Domain', type: 'select', options: DOMAINS, required: true },
    { name: 'estimatedValue', label: 'Estimated value (INR)', type: 'money', placeholder: 'e.g. 45 L, 2.4 Cr, 4500000' },
    { name: 'deadline', label: 'Deadline (IST)', type: 'datetime', required: true },
    { name: 'status', label: 'Action status', type: 'select', options: TENDER_STATUSES },
    { name: 'referenceNo', label: 'Reference no.', type: 'text' },
    { name: 'dpiitExemption', label: 'DPIIT/Startup exemption', type: 'bool' },
    { name: 'primeContractorMatch', label: 'Prime contractor match', type: 'bool' },
    { name: 'primeContractors', label: 'Likely prime contractors', type: 'text', wide: true },
    { name: 'url', label: 'Portal link', type: 'text', wide: true, placeholder: 'https://' },
    { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
  ],
  leads: [
    { name: 'company', label: 'Company name', type: 'text', required: true, wide: true },
    { name: 'city', label: 'City', type: 'select', options: CITIES, required: true },
    { name: 'signalType', label: 'Signal type', type: 'select', options: SIGNAL_TYPES, required: true },
    { name: 'signalDetail', label: 'Signal detail', type: 'text', wide: true, placeholder: 'e.g. Posted 2 SRE roles on Naukri' },
    { name: 'contactName', label: 'Decision maker', type: 'text' },
    { name: 'contactRole', label: 'Role', type: 'text' },
    { name: 'contactEmail', label: 'Email', type: 'text' },
    { name: 'contactPhone', label: 'Phone', type: 'text' },
    { name: 'contactLinkedIn', label: 'LinkedIn URL', type: 'text', wide: true },
    { name: 'priorityScore', label: 'Priority score (0–100)', type: 'number', required: true },
    { name: 'outreachStatus', label: 'Outreach status', type: 'select', options: OUTREACH_STATUSES },
    { name: 'meetingAt', label: 'Meeting (IST)', type: 'datetime' },
    { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
  ],
  events: [
    { name: 'name', label: 'Event name', type: 'text', required: true, wide: true },
    { name: 'date', label: 'Date (IST)', type: 'datetime', required: true },
    { name: 'endDate', label: 'End date (IST)', type: 'datetime' },
    { name: 'location', label: 'Location', type: 'text', required: true, wide: true },
    { name: 'organizer', label: 'Organizer', type: 'text' },
    { name: 'url', label: 'Event link', type: 'text', placeholder: 'https://' },
    { name: 'targetAudience', label: 'Target audience', type: 'text', required: true, wide: true },
    { name: 'attending', label: 'Attending', type: 'bool' },
    { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
  ],
}

export const labelFor = (feed: Feed, field: string) => FIELDS[feed].find((f) => f.name === field)?.label ?? field

/** Swaps the leading field name of a validation reason for its human label. */
export const humanReason = (feed: Feed, reason: string) => {
  const field = reason.split(' ')[0]
  return reason.replace(field, labelFor(feed, field))
}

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
    else if (x === undefined || x === null) v[f.name] = ''
    else if (f.type === 'datetime') v[f.name] = toIstInput(String(x))
    else v[f.name] = String(x)
  }
  return v
}

export function RecordForm({ open, mode, onClose, dispatch }: { open: boolean; mode: FormMode; onClose: () => void; dispatch: (a: Action) => void }) {
  const [feed, setFeed] = useState<Feed>(mode.feed ?? 'tenders')
  const [values, setValues] = useState<Values>(() => toValues(mode.feed ?? 'tenders', mode.kind === 'edit' ? mode.record : undefined))
  const [error, setError] = useState<{ field: string; message: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const uid = useId()

  const switchFeed = (f: Feed) => {
    setFeed(f)
    setValues(toValues(f))
    setError(null)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const res = normalizeRow(feed, values, 0)
    if (!res.ok) {
      setError({ field: res.reason.split(' ')[0], message: humanReason(feed, res.reason) })
      return
    }
    const now = new Date().toISOString()
    if (mode.kind === 'add') {
      dispatch({ type: 'add', feed, record: { ...newRecordDefaults(feed), ...res.record, id: newId(), createdAt: now, updatedAt: now, source: 'manual' } as AnyRecord })
    } else {
      const patch: Record<string, unknown> = { ...res.record }
      for (const f of FIELDS[feed]) if (!(f.name in patch) && f.type !== 'bool') patch[f.name] = f.type === 'money' ? null : undefined
      dispatch({ type: 'update', feed, id: mode.record.id, patch })
    }
    onClose()
  }

  const noun = FEED_META[feed].label.toLowerCase()
  const inputCls = (name: string) =>
    cx(
      'mt-1 block w-full rounded-lg border bg-zinc-950 px-2.5 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-600 [color-scheme:dark] focus:outline-none',
      error?.field === name ? 'border-red-500/70 focus:border-red-400' : 'border-zinc-700/80 focus:border-cyan-400/60',
    )

  return (
    <>
      <Modal
        open={open && !confirmDelete}
        onClose={onClose}
        title={mode.kind === 'add' ? 'Quick add' : `Edit ${noun}`}
        size="lg"
        footer={
          <>
            {mode.kind === 'edit' && (
              <Button variant="ghost" className="mr-auto text-red-300 hover:bg-red-500/10 hover:text-red-200" onClick={() => setConfirmDelete(true)}>
                <Trash2 aria-hidden className="size-4" />Delete
              </Button>
            )}
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" type="submit" form={`${uid}-form`}>Save {noun}</Button>
          </>
        }
      >
        {mode.kind === 'add' && (
          <div role="radiogroup" aria-label="Record type" className="mb-4 inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            {(Object.keys(FEED_META) as Feed[]).map((f) => {
              const { label, icon: Icon } = FEED_META[f]
              return (
                <label key={f} className={cx('flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-sm has-focus-visible:outline-2 has-focus-visible:outline-cyan-400', feed === f ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200')}>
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
            const set = (v: string | boolean) => setValues((cur) => ({ ...cur, [f.name]: v }))
            if (f.type === 'bool') {
              return (
                <label key={f.name} htmlFor={id} className="flex items-center gap-2 self-end pb-1.5 text-sm text-zinc-300">
                  <input {...common} type="checkbox" checked={values[f.name] === true} onChange={(e) => set(e.target.checked)} className="size-4 accent-cyan-400" />
                  {f.label}
                </label>
              )
            }
            return (
              <div key={f.name} className={cx(f.wide && 'sm:col-span-2')}>
                <label htmlFor={id} className={cx('text-xs font-medium text-zinc-400', f.required && "after:ml-0.5 after:text-cyan-400 after:content-['*']")}>
                  {f.label}
                </label>
                {f.type === 'select' ? (
                  <select {...common} value={String(values[f.name])} onChange={(e) => set(e.target.value)} className={inputCls(f.name)}>
                    {(f.required || !values[f.name]) && <option value="">Select…</option>}
                    {f.options!.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : f.type === 'textarea' ? (
                  <textarea {...common} rows={2} value={String(values[f.name])} onChange={(e) => set(e.target.value)} className={inputCls(f.name)} />
                ) : (
                  <input
                    {...common}
                    type={f.type === 'datetime' ? 'datetime-local' : f.type === 'number' ? 'number' : 'text'}
                    inputMode={f.type === 'money' ? 'decimal' : undefined}
                    min={f.type === 'number' ? 0 : undefined}
                    max={f.type === 'number' ? 100 : undefined}
                    placeholder={f.placeholder}
                    value={String(values[f.name])}
                    onChange={(e) => set(e.target.value)}
                    className={inputCls(f.name)}
                  />
                )}
                {invalid && <p id={errId} className="mt-1 text-xs text-red-300">{error!.message}</p>}
              </div>
            )
          })}
        </form>
      </Modal>
      {mode.kind === 'edit' && (
        <ConfirmDialog
          open={confirmDelete}
          title={`Delete this ${noun}?`}
          message="It will be removed from the dashboard, and future imports won't add it back."
          confirmLabel={`Delete ${noun}`}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false)
            dispatch({ type: 'remove', feed, id: mode.record.id })
            onClose()
          }}
        />
      )}
    </>
  )
}
