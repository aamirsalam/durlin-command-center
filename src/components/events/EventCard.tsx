import { useState } from 'react'
import { MapPin, Users, Pencil, X, Plus, ExternalLink } from 'lucide-react'
import { newId } from '../../types'
import type { EventItem, ChecklistItem } from '../../types'
import type { Action } from '../../state/store'
import { AutoFoundBadge } from '../AutoFoundBadge'
import { cx } from '../ui/cx'

const ist = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...o })

export function EventCard({ event, now, onEdit, dispatch }: { event: EventItem; now: Date; onEdit: (e: EventItem) => void; dispatch: (a: Action) => void }) {
  const [draft, setDraft] = useState('')
  const setChecklist = (checklist: ChecklistItem[]) => dispatch({ type: 'update', feed: 'events', id: event.id, patch: { checklist } })
  const done = event.checklist.filter((c) => c.done).length
  const total = event.checklist.length
  const past = Date.parse(event.endDate ?? event.date) < now.getTime()
  const days = Math.ceil((Date.parse(event.date) - now.getTime()) / 86400_000)
  const midnight = ist(event.date, { hour: 'numeric', minute: '2-digit', hour12: false }) === '00:00'

  return (
    <article className={cx('flex flex-col rounded-xl border border-ink-800 bg-ink-900/60 p-4', past && 'opacity-70')}>
      <div className="flex items-start gap-3">
        <div className="grid w-12 shrink-0 place-items-center rounded-lg border border-ink-800 bg-ink-950 py-1.5 text-center">
          <span className="text-[11px] font-medium text-gold-300">{ist(event.date, { month: 'short' })}</span>
          <span className="text-lg font-semibold leading-tight text-ink-50 tabular-nums">{ist(event.date, { day: 'numeric' })}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-medium text-ink-100">{event.name}</h3>
          {event.source === 'auto' && <AutoFoundBadge />}
          <p className="flex flex-wrap gap-x-2 text-xs text-ink-500">
            <span>{ist(event.date, { weekday: 'short' })}{!midnight && `, ${ist(event.date, { hour: 'numeric', minute: '2-digit' })}`}</span>
            {event.organizer && <span>{event.organizer}</span>}
            {!past && days >= 0 && <span className={days <= 3 ? 'text-apricot-300' : 'text-ink-400'}>{days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}</span>}
          </p>
        </div>
        <button type="button" onClick={() => onEdit(event)} aria-label={`Edit ${event.name}`} className="rounded-md p-1 text-ink-500 hover:bg-ink-800 hover:text-ink-200">
          <Pencil className="size-3.5" />
        </button>
      </div>

      <dl className="mt-3 space-y-1 text-xs text-ink-400">
        <div className="flex gap-1.5"><dt className="sr-only">Location</dt><MapPin aria-hidden className="mt-px size-3.5 shrink-0 text-ink-500" /><dd>{event.location}</dd></div>
        <div className="flex gap-1.5"><dt className="sr-only">Target audience</dt><Users aria-hidden className="mt-px size-3.5 shrink-0 text-ink-500" /><dd>{event.targetAudience}</dd></div>
        {event.url && (
          <div className="flex gap-1.5"><dt className="sr-only">Link</dt><ExternalLink aria-hidden className="mt-px size-3.5 shrink-0 text-ink-500" /><dd><a href={event.url} target="_blank" rel="noreferrer" className="text-gold-300 hover:underline">Event page</a></dd></div>
        )}
      </dl>

      <div className="mt-3 flex items-center justify-between border-t border-ink-800 pt-3">
        <span className="text-xs font-medium text-ink-400">Prep checklist</span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-1 w-16 overflow-hidden rounded-full bg-ink-800">
            <span className={cx('block h-full rounded-full', done === total && total > 0 ? 'bg-sea-400' : 'bg-gold-400')} style={{ width: total ? `${(done / total) * 100}%` : 0 }} />
          </span>
          <span className="text-xs tabular-nums text-ink-400">{done}/{total}</span>
        </span>
      </div>
      <ul className="mt-2 space-y-0.5">
        {event.checklist.map((c) => (
          <li key={c.id} className="group flex items-center gap-2 rounded px-1 py-0.5 hover:bg-ink-800/50">
            <input
              type="checkbox"
              id={`${event.id}-${c.id}`}
              checked={c.done}
              onChange={() => setChecklist(event.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
              className="size-3.5 accent-sea-400"
            />
            <label htmlFor={`${event.id}-${c.id}`} className={cx('flex-1 cursor-pointer text-xs', c.done ? 'text-ink-500 line-through' : 'text-ink-300')}>{c.text}</label>
            <button
              type="button"
              aria-label={`Remove ${c.text}`}
              onClick={() => setChecklist(event.checklist.filter((x) => x.id !== c.id))}
              className="rounded p-0.5 text-ink-500 opacity-0 hover:text-rose-300 focus-visible:opacity-100 group-hover:opacity-100"
            >
              <X className="size-3" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-1.5 flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim()) return
          setChecklist([...event.checklist, { id: newId(), text: draft.trim(), done: false }])
          setDraft('')
        }}
      >
        <Plus aria-hidden className="size-3.5 text-ink-500" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={`Add checklist item to ${event.name}`}
          placeholder="Add item"
          className="flex-1 bg-transparent py-0.5 text-xs text-ink-300 placeholder:text-ink-500"
        />
      </form>

      <div className="mt-auto flex items-center justify-between pt-3">
        <span className="text-xs text-ink-400">Attending</span>
        <button
          type="button"
          role="switch"
          aria-checked={event.attending}
          aria-label={`Attending ${event.name}`}
          onClick={() => dispatch({ type: 'update', feed: 'events', id: event.id, patch: { attending: !event.attending } })}
          className={cx('relative h-5 w-9 cursor-pointer rounded-full transition-colors before:absolute before:-inset-3 before:content-[\'\'] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400', event.attending ? 'bg-sea-400' : 'bg-ink-700')}
        >
          <span className={cx('absolute left-0 top-0.5 size-4 rounded-full bg-ink-50 shadow transition-transform', event.attending ? 'translate-x-4.5' : 'translate-x-0.5')} />
        </button>
      </div>
    </article>
  )
}
