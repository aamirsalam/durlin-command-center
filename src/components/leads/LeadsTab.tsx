import { useState } from 'react'
import { Mail, Phone, Link2, CalendarClock } from 'lucide-react'
import { CITIES, SIGNAL_TYPES, OUTREACH_STATUSES } from '../../types'
import type { Lead, OutreachStatus } from '../../types'
import type { Action } from '../../state/store'
import { hasUpcomingMeeting } from '../../lib/kpis'
import { parseDate } from '../../lib/dates'
import { formatIst } from '../CountdownBadge'
import { MultiSelect } from '../ui/MultiSelect'
import { FilterBar } from '../ui/FilterBar'
import { EmptyState } from '../ui/EmptyState'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { cx } from '../ui/cx'
import { PRESET_LABELS, type Preset } from '../nav'

export interface LeadFilters { cities: string[]; signals: string[]; statuses: string[] }
export const NO_LEAD_FILTERS: LeadFilters = { cities: [], signals: [], statuses: [] }

export function filterLeads(leads: Lead[], f: LeadFilters, search: string, preset: Preset | undefined, now: Date): Lead[] {
  const q = search.trim().toLowerCase()
  return leads.filter((l) =>
    (!f.cities.length || f.cities.includes(l.city)) &&
    (!f.signals.length || f.signals.includes(l.signalType)) &&
    (!f.statuses.length || f.statuses.includes(l.outreachStatus)) &&
    (preset !== 'meetings' || hasUpcomingMeeting(l, now)) &&
    (!q || l.company.toLowerCase().includes(q) || (l.contactName ?? '').toLowerCase().includes(q)),
  )
}

export const sortLeads = (leads: Lead[]) => [...leads].sort((a, b) => b.priorityScore - a.priorityScore)

const OUTREACH_STYLE: Record<OutreachStatus, string> = {
  'Not Contacted': 'text-zinc-300 border-zinc-700',
  Contacted: 'text-sky-200 border-sky-400/40',
  Replied: 'text-cyan-200 border-cyan-400/40',
  'Meeting Scheduled': 'text-amber-200 border-amber-400/40 bg-amber-400/5',
  'Proposal Sent': 'text-violet-200 border-violet-400/40',
  Won: 'text-emerald-200 border-emerald-400/40 bg-emerald-400/5',
  Lost: 'text-zinc-500 border-zinc-800',
}

function Priority({ score }: { score: number }) {
  const tone = score >= 75 ? 'bg-cyan-400' : score >= 50 ? 'bg-zinc-400' : 'bg-zinc-600'
  const text = score >= 75 ? 'text-cyan-300' : score >= 50 ? 'text-zinc-200' : 'text-zinc-500'
  return (
    <div className="flex items-center gap-2" title={`Priority ${score}/100`}>
      <span className={cx('w-7 text-right text-sm font-semibold tabular-nums', text)}>{score}</span>
      <span aria-hidden className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-800">
        <span className={cx('block h-full rounded-full', tone)} style={{ width: `${score}%` }} />
      </span>
    </div>
  )
}

export function LeadsTab({ leads, search, preset, now, onEdit, onClearPreset, dispatch, onQuickAdd, onImport }: {
  leads: Lead[]
  search: string
  preset?: Preset
  now: Date
  onEdit: (l: Lead) => void
  onClearPreset: () => void
  dispatch: (a: Action) => void
  onQuickAdd: () => void
  onImport: () => void
}) {
  const [f, setF] = useState<LeadFilters>(NO_LEAD_FILTERS)
  const [scheduling, setScheduling] = useState<Lead | null>(null)
  const [when, setWhen] = useState('')

  if (!leads.length) return <EmptyState text="No leads yet. Add a company showing buying signals, or import research." onQuickAdd={onQuickAdd} onImport={onImport} />
  const rows = sortLeads(filterLeads(leads, f, search, preset, now))
  const set = (patch: Partial<LeadFilters>) => setF((cur) => ({ ...cur, ...patch }))

  const changeStatus = (l: Lead, s: OutreachStatus) => {
    if (s === 'Meeting Scheduled') {
      setWhen('')
      setScheduling(l)
    } else dispatch({ type: 'update', feed: 'leads', id: l.id, patch: { outreachStatus: s } })
  }
  const meetingIso = when ? parseDate(when, 'deadline') : null

  return (
    <div>
      <FilterBar presetLabel={preset && PRESET_LABELS[preset]} onClearPreset={onClearPreset} shown={rows.length} total={leads.length}>
        <MultiSelect label="City" options={CITIES} value={f.cities} onChange={(cities) => set({ cities })} />
        <MultiSelect label="Signal" options={SIGNAL_TYPES} value={f.signals} onChange={(signals) => set({ signals })} />
        <MultiSelect label="Outreach" options={OUTREACH_STATUSES} value={f.statuses} onChange={(statuses) => set({ statuses })} />
      </FilterBar>
      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="bg-zinc-900/80 text-left text-[11px] font-medium uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-3 py-2 font-medium">Company</th>
              <th className="px-3 py-2 font-medium">Buying signal</th>
              <th className="px-3 py-2 font-medium">Decision maker</th>
              <th className="px-3 py-2 font-medium">Priority</th>
              <th className="px-3 py-2 font-medium">Outreach</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/80">
            {rows.map((l) => (
              <tr key={l.id} onClick={() => onEdit(l)} className={cx('cursor-pointer transition-colors hover:bg-zinc-800/40', l.outreachStatus === 'Lost' && 'opacity-60')}>
                <td className="px-3 py-2.5">
                  <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(l) }} className="block text-left font-medium text-zinc-100 hover:text-cyan-300 focus-visible:text-cyan-300 focus-visible:outline-none">
                    {l.company}
                  </button>
                  <div className="text-xs text-zinc-500">{l.city}</div>
                </td>
                <td className="max-w-[320px] px-3 py-2.5 text-xs">
                  <div className="text-zinc-300">{l.signalType}</div>
                  {l.signalDetail && <div className="text-zinc-500">{l.signalDetail}</div>}
                </td>
                <td className="px-3 py-2.5 text-xs">
                  <div className="text-zinc-200">{l.contactName ?? <span className="text-zinc-600">Unknown</span>}</div>
                  <div className="flex items-center gap-2 text-zinc-500">
                    {l.contactRole && <span>{l.contactRole}</span>}
                    <span className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      {l.contactEmail && <a href={`mailto:${l.contactEmail}`} aria-label={`Email ${l.contactName ?? l.company}`} className="rounded p-0.5 hover:text-cyan-300"><Mail className="size-3.5" /></a>}
                      {l.contactPhone && <a href={`tel:${l.contactPhone.replace(/\s/g, '')}`} aria-label={`Call ${l.contactName ?? l.company}`} className="rounded p-0.5 hover:text-cyan-300"><Phone className="size-3.5" /></a>}
                      {l.contactLinkedIn && <a href={l.contactLinkedIn} target="_blank" rel="noreferrer" aria-label={`LinkedIn of ${l.contactName ?? l.company}`} className="rounded p-0.5 hover:text-cyan-300"><Link2 className="size-3.5" /></a>}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5"><Priority score={l.priorityScore} /></td>
                <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <select
                    aria-label={`Outreach status for ${l.company}`}
                    value={l.outreachStatus}
                    onChange={(e) => changeStatus(l, e.target.value as OutreachStatus)}
                    className={cx('rounded-md border bg-zinc-900 px-2 py-1 text-xs focus:outline-none focus-visible:border-cyan-400', OUTREACH_STYLE[l.outreachStatus])}
                  >
                    {OUTREACH_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  {l.outreachStatus === 'Meeting Scheduled' && l.meetingAt && (
                    <div className={cx('mt-1 flex items-center gap-1 text-[11px]', Date.parse(l.meetingAt) > now.getTime() ? 'text-amber-300' : 'text-zinc-500')}>
                      <CalendarClock aria-hidden className="size-3" />{formatIst(l.meetingAt)}
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={5} className="px-3 py-10 text-center text-sm text-zinc-500">No leads match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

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
        <label className="block text-xs font-medium text-zinc-400">
          Meeting date and time (IST)
          <input
            type="datetime-local"
            data-autofocus
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 [color-scheme:dark] focus:border-cyan-400/60 focus:outline-none"
          />
        </label>
      </Modal>
    </div>
  )
}
