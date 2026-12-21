import type { ReactNode } from 'react'
import { Pencil, TriangleAlert } from 'lucide-react'
import type { AnyRecord, Feed, Lead, Tender } from '../types'
import { formatINR } from '../lib/money'
import { toIstInput } from '../lib/dates'
import { dpiitStatus, needsCheck, signalOf, webLink } from '../lib/labels'
import { formatIst } from './CountdownBadge'
import { FIELDS, type Field } from './fields'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { LinkedText } from './ui/LinkedText'
import { cx } from './ui/cx'

const TITLE_FIELD: Record<Feed, string> = { tenders: 'title', leads: 'company', events: 'name' }
const LINK = 'text-gold-300 underline-offset-2 hover:underline'

function show(f: Field, record: AnyRecord): ReactNode {
  const v = (record as unknown as Record<string, unknown>)[f.name]
  if (f.type === 'dpiit') return dpiitStatus(record as Tender)
  if (f.name === 'signalType') return signalOf(record as Lead)
  if (f.type === 'money') return formatINR((v as number | null | undefined) ?? null)
  if (f.type === 'bool') return v ? 'Yes' : 'No'
  if (v === undefined || v === null || v === '') return null
  const text = String(v)
  if (f.type === 'datetime') return formatIst(text, !toIstInput(text).endsWith('T00:00'))
  if (f.type === 'email') return <a href={`mailto:${text}`} className={LINK}>{text}</a>
  if (f.type === 'tel') return <a href={`tel:${text.replace(/\s/g, '')}`} className={LINK}>{text}</a>
  if (f.type === 'url') {
    const href = webLink(text)
    return href ? <a href={href} target="_blank" rel="noreferrer" className={LINK}>{href}</a> : text
  }
  return <LinkedText text={text} />
}

/** Everything known about one record, notes first. Editing is one button away. */
export function RecordDetails({ feed, record, onClose, onEdit }: { feed: Feed; record: AnyRecord; onClose: () => void; onEdit: () => void }) {
  const rows = FIELDS[feed]
    .filter((f) => f.name !== TITLE_FIELD[feed] && f.name !== 'notes')
    .map((f) => ({ f, value: show(f, record) }))
    .filter((r) => r.value !== null)
  const check = needsCheck(record)

  return (
    <Modal
      open
      onClose={onClose}
      title={String((record as unknown as Record<string, unknown>)[TITLE_FIELD[feed]])}
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button variant="primary" onClick={onEdit}><Pencil aria-hidden className="size-4" />Edit</Button>
        </>
      }
    >
      {record.notes && (
        <section aria-label="Notes" className={cx('mb-4 rounded-lg border p-3 text-sm', check ? 'border-apricot-400/40 bg-apricot-400/5 text-apricot-100' : 'border-ink-800 bg-ink-950/60 text-ink-200')}>
          {check && <p className="mb-1 flex items-center gap-1.5 font-medium text-apricot-200"><TriangleAlert aria-hidden className="size-4 shrink-0" />Check before you act</p>}
          <p className="whitespace-pre-line wrap-anywhere"><LinkedText text={record.notes} /></p>
        </section>
      )}
      <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        {rows.map(({ f, value }) => (
          <div key={f.name} className={cx('min-w-0', f.wide && 'sm:col-span-2')}>
            <dt className="text-xs text-ink-500">{f.label}</dt>
            <dd className="mt-0.5 text-sm text-ink-100 wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      {feed === 'leads' && (record as Lead).wins?.map((w, i) => (
        <section key={`${w.at}-${i}`} aria-label={`Win ${i + 1}`} className="mt-4 rounded-lg border border-ink-800 bg-ink-950/60 p-3 text-sm text-ink-200">
          <p className="mb-1 text-xs text-ink-500"><span className="font-medium text-gold-300">Win {i + 1}</span> · {formatIst(w.at, false)} · {w.signalType}{w.priorityScore !== undefined && ` · priority ${w.priorityScore}`}</p>
          <p className="wrap-anywhere"><LinkedText text={w.signalDetail} /></p>
          {w.notes && <p className="mt-1 whitespace-pre-line text-ink-400 wrap-anywhere"><LinkedText text={w.notes} /></p>}
        </section>
      ))}
    </Modal>
  )
}
