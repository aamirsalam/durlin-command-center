import { useState } from 'react'
import { Mail, Phone, Link2, CalendarClock } from 'lucide-react'
import { CITIES, SIGNAL_TYPES, OUTREACH_STATUSES } from '../../types'
import type { Lead, OutreachStatus } from '../../types'
import type { Action } from '../../state/store'
import { hasUpcomingMeeting } from '../../lib/kpis'
import { parseDate, toIstInput } from '../../lib/dates'
import { formatIst } from '../CountdownBadge'
import { MultiSelect } from '../ui/MultiSelect'
import { FilterBar } from '../ui/FilterBar'
import { EmptyState } from '../ui/EmptyState'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { usePaged } from '../ui/usePaged'
import { LinkedText } from '../ui/LinkedText'
import { AutoFoundBadge } from '../AutoFoundBadge'
import { NotesBadge } from '../NotesBadge'
import { signalOf, webLink } from '../../lib/labels'
import { PRESET_LABELS, type LeadFilters, type Preset } from '../nav'

export function filterLeads(leads: Lead[], f: LeadFilters, search: string, preset: Preset | undefined, now: Date): Lead[] {
  const q = search.trim().toLowerCase()
  return leads.filter((l) =>
    (!f.cities.length || f.cities.includes(l.city)) &&
    (!f.signals.length || f.signals.includes(signalOf(l))) &&
    (!f.statuses.length || f.statuses.includes(l.outreachStatus)) &&
    (preset !== 'meetings' || hasUpcomingMeeting(l, now)) &&
    (!q || l.company.toLowerCase().includes(q) || (l.contactName ?? '').toLowerCase().includes(q)),
  )
}

export const sortLeads = (leads: Lead[]) => [...leads].sort((a, b) => b.priorityScore - a.priorityScore)

const OUTREACH_STYLE: Record<OutreachStatus, string> = {
  'Not Contacted': 'text-ink-300 border-ink-700',
  Contacted: 'text-sea-200 border-sea-400/40',
  Replied: 'text-gold-200 border-gold-400/40',
  'Meeting Scheduled': 'text-apricot-200 border-apricot-400/40 bg-apricot-400/5',
  'Proposal Sent': 'text-lilac-200 border-lilac-400/40',
  Won: 'text-sea-200 border-sea-400/40 bg-sea-400/5',
  Lost: 'text-ink-500 border-ink-800',
}

function Priority({ score }: { score: number }) {
  const tone = score >= 75 ? 'bg-gold-400' : score >= 50 ? 'bg-ink-400' : 'bg-ink-500'
  return (
    <div className="flex items-center gap-2" title={`Priority ${score}/100`}>
      <span className="text-right text-sm max-lg:min-w-0 lg:w-7 font-semibold tabular-nums text-ink-100">{score}</span>
      <span aria-hidden className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-800 max-sm:w-10">
        <span className={cx('block h-full rounded-full', tone)} style={{ width: `${score}%` }} />
      </span>
    </div>
  )
}

export function LeadsTab({ leads, filters: f, onFilters, search, preset, now, onOpen, onClearPreset, dispatch, onQuickAdd, onImport }: {
  leads: Lead[]
  filters: LeadFilters
  onFilters: (f: LeadFilters) => void
  search: string
  preset?: Preset
  now: Date
  onOpen: (l: Lead) => void
  onClearPreset: () => void
  dispatch: (a: Action) => void
  onQuickAdd: () => void
  onImport: () => void
}) {
  const [scheduling, setScheduling] = useState<Lead | null>(null)
  const [when, setWhen] = useState('')

  const rows = sortLeads(filterLeads(leads, f, search, preset, now))
  const { visible, more } = usePaged(rows, JSON.stringify([f, search, preset]))
  if (!leads.length) return <EmptyState text="No leads yet. Add a company showing buying signals, or import research." onQuickAdd={onQuickAdd} onImport={onImport} />
  const set = (patch: Partial<LeadFilters>) => onFilters({ ...f, ...patch })
  const schedule = (l: Lead) => {
    setWhen(l.meetingAt ? toIstInput(l.meetingAt) : '')
    setScheduling(l)
  }

  const changeStatus = (l: Lead, s: OutreachStatus) => {
    if (s === 'Meeting Scheduled') schedule(l)
    else dispatch({ type: 'update', feed: 'leads', id: l.id, patch: { outreachStatus: s } })
  }
  const meetingIso = when ? parseDate(when, 'deadline') : null

  return (
    <div>
      <FilterBar presetLabel={preset && PRESET_LABELS[preset]} onClearPreset={onClearPreset} shown={rows.length} total={leads.length}>
        <MultiSelect label="City" options={CITIES} value={f.cities} onChange={(cities) => set({ cities })} />
        <MultiSelect label="Signal" options={SIGNAL_TYPES} value={f.signals} onChange={(signals) => set({ signals })} />
        <MultiSelect label="Outreach" options={OUTREACH_STATUSES} value={f.statuses} onChange={(statuses) => set({ statuses })} />
      </FilterBar>
      <div className="rounded-lg lg:border lg:border-ink-800">
        {/* Below 1024px each row becomes a card (.cards in index.css). The roles keep it a table for screen readers. */}
        <table role="table" className="cards w-full text-sm">
          <thead role="rowgroup" className="bg-ink-900 text-left text-xs font-medium text-ink-400">
            <tr role="row">
              <th role="columnheader" className="px-3 py-2 font-medium">Company</th>
              <th role="columnheader" className="px-3 py-2 font-medium">Buying signal</th>
              <th role="columnheader" className="px-3 py-2 font-medium">Decision maker</th>
              <th role="columnheader" className="px-3 py-2 font-medium">Priority</th>
              <th role="columnheader" className="px-3 py-2 font-medium">Outreach</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="lg:divide-y lg:divide-ink-800/80">
            {visible.map((l) => {
              const linkedIn = webLink(l.contactLinkedIn)
              const who = l.contactName ?? l.company
              const icon = 'tap rounded p-1 hover:text-gold-300'
              return (
                <tr role="row" key={l.id} onClick={() => onOpen(l)} className="cursor-pointer transition-colors hover:bg-ink-800/40">
                  <td role="cell" className="px-3 py-2.5 max-lg:basis-full">
                    <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(l) }} className={cx('block text-left font-medium wrap-anywhere hover:text-gold-300 focus-visible:text-gold-300', l.outreachStatus === 'Lost' ? 'text-ink-400' : 'text-ink-100')}>
                      {l.company}
                    </button>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">{l.city}{l.source === 'auto' && <AutoFoundBadge />}<NotesBadge record={l} /></div>
                  </td>
                  <td role="cell" className="max-w-[320px] px-3 py-2.5 text-xs max-lg:order-3 max-lg:max-w-none max-lg:basis-full">
                    <div className="text-ink-300">{signalOf(l)}</div>
                    {l.signalDetail && <div className="text-ink-500 wrap-anywhere"><LinkedText text={l.signalDetail} /></div>}
                    {l.wins?.map((w, i) => (
                      <div key={`${w.at}-${i}`} className="mt-1 text-ink-500 wrap-anywhere">
                        <span className="font-medium text-gold-300">Win {i + 1}</span> · {formatIst(w.at, false)} · <LinkedText text={w.signalDetail} />
                      </div>
                    ))}
                  </td>
                  <td role="cell" className="px-3 py-2.5 text-xs max-lg:order-4 max-lg:basis-full">
                    <div className="text-ink-200 wrap-anywhere">{l.contactName ?? <span className="text-ink-500">No contact yet</span>}</div>
                    <div className="flex flex-wrap items-center gap-x-2 text-ink-500">
                      {l.contactRole && <span className="wrap-anywhere">{l.contactRole}</span>}
                      <span className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        {l.contactEmail && <a href={`mailto:${l.contactEmail}`} aria-label={`Email ${who}`} className={icon}><Mail aria-hidden className="size-4" /></a>}
                        {l.contactPhone && <a href={`tel:${l.contactPhone.replace(/\s/g, '')}`} aria-label={`Call ${who}`} className={icon}><Phone aria-hidden className="size-4" /></a>}
                        {linkedIn && <a href={linkedIn} target="_blank" rel="noreferrer" aria-label={`LinkedIn of ${who}`} className={icon}><Link2 aria-hidden className="size-4" /></a>}
                      </span>
                    </div>
                  </td>
                  <td role="cell" className="px-3 py-2.5 max-lg:order-1"><Priority score={l.priorityScore} /></td>
                  <td role="cell" className="px-3 py-2.5 max-lg:order-2 max-lg:ml-auto" onClick={(e) => e.stopPropagation()}>
                    <select
                      aria-label={`Outreach status for ${l.company}`}
                      value={l.outreachStatus}
                      onChange={(e) => changeStatus(l, e.target.value as OutreachStatus)}
                      className={cx('tap rounded-md border bg-ink-900 px-2 py-1 text-xs focus-visible:border-gold-400', OUTREACH_STYLE[l.outreachStatus])}
                    >
                      {OUTREACH_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    {l.outreachStatus === 'Meeting Scheduled' && (
                      <button type="button" onClick={() => schedule(l)} aria-label={`Change meeting time with ${l.company}`} className={cx('tap mt-1 flex items-center gap-1 rounded text-[11px] hover:underline', l.meetingAt && Date.parse(l.meetingAt) > now.getTime() ? 'text-apricot-300' : 'text-ink-500')}>
                        <CalendarClock aria-hidden className="size-3" />{l.meetingAt ? formatIst(l.meetingAt) : 'Set a time'}
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <p className="px-3 py-10 text-center text-sm text-ink-500">No leads match these filters.</p>}
      </div>
      {more}

      <Modal
        open={!!scheduling}
        onClose={() => setScheduling(null)}
        title={`Schedule meeting${scheduling ? ` with ${scheduling.company}` : ''}`}
        size="sm"
        footer={
          <>
            <Button onClick={() => setScheduling(null)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!meetingIso}
              onClick={() => {
                dispatch({ type: 'update', feed: 'leads', id: scheduling!.id, patch: { outreachStatus: 'Meeting Scheduled', meetingAt: meetingIso! } })
                setScheduling(null)
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <label className="block text-xs font-medium text-ink-400">
          Meeting date and time (IST)
          <input
            type="datetime-local"
            data-autofocus
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-ink-700 bg-ink-950 px-3 py-2 text-sm text-ink-100 [color-scheme:dark] focus:border-gold-400/60"
          />
        </label>
      </Modal>
    </div>
  )
}
