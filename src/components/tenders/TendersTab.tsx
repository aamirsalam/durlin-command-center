import { useState } from 'react'
import { Handshake } from 'lucide-react'
import { PORTALS, DOMAINS, TENDER_STATUSES } from '../../types'
import type { Tender, TenderStatus } from '../../types'
import type { Action } from '../../state/store'
import { isActiveTender, isDueWithinWeek } from '../../lib/kpis'
import { formatINR } from '../../lib/money'
import { CountdownBadge } from '../CountdownBadge'
import { Badge } from '../ui/Badge'
import { MultiSelect } from '../ui/MultiSelect'
import { FilterBar, Toggle } from '../ui/FilterBar'
import { EmptyState } from '../ui/EmptyState'
import { cx } from '../ui/cx'
import { PRESET_LABELS, type Preset } from '../nav'

export interface TenderFilters { portals: string[]; domains: string[]; statuses: string[]; primeOnly: boolean; dpiitOnly: boolean }
export const NO_TENDER_FILTERS: TenderFilters = { portals: [], domains: [], statuses: [], primeOnly: false, dpiitOnly: false }

export function filterTenders(tenders: Tender[], f: TenderFilters, search: string, preset: Preset | undefined, now: Date): Tender[] {
  const q = search.trim().toLowerCase()
  return tenders.filter((t) =>
    (!f.portals.length || f.portals.includes(t.portal)) &&
    (!f.domains.length || f.domains.includes(t.domain)) &&
    (!f.statuses.length || f.statuses.includes(t.status)) &&
    (!f.primeOnly || t.primeContractorMatch) &&
    (!f.dpiitOnly || t.dpiitExemption) &&
    (preset !== 'active' || isActiveTender(t, now)) &&
    (preset !== 'deadlinesUnder7d' || isDueWithinWeek(t, now)) &&
    (preset !== 'pitches' || t.status === 'Subcontracting Outreach') &&
    (!q || t.title.toLowerCase().includes(q) || t.authority.toLowerCase().includes(q)),
  )
}

export function sortTenders(tenders: Tender[], now: Date): Tender[] {
  const n = now.getTime()
  return [...tenders].sort((a, b) => {
    const [da, db] = [Date.parse(a.deadline), Date.parse(b.deadline)]
    const [ca, cb] = [da <= n, db <= n]
    if (ca !== cb) return ca ? 1 : -1
    return ca ? db - da : da - db
  })
}

export const STATUS_STYLE: Record<TenderStatus, string> = {
  New: 'text-zinc-200 border-zinc-700',
  'Subcontracting Outreach': 'text-violet-200 border-violet-400/40 bg-violet-400/5',
  Bidding: 'text-cyan-200 border-cyan-400/40 bg-cyan-400/5',
  Passed: 'text-zinc-500 border-zinc-800',
}

export function TendersTab({ tenders, search, preset, now, onEdit, onClearPreset, dispatch, onQuickAdd, onImport }: {
  tenders: Tender[]
  search: string
  preset?: Preset
  now: Date
  onEdit: (t: Tender) => void
  onClearPreset: () => void
  dispatch: (a: Action) => void
  onQuickAdd: () => void
  onImport: () => void
}) {
  const [f, setF] = useState<TenderFilters>(NO_TENDER_FILTERS)
  if (!tenders.length) return <EmptyState text="No tenders yet. Add one by hand or import today's research." onQuickAdd={onQuickAdd} onImport={onImport} />
  const rows = sortTenders(filterTenders(tenders, f, search, preset, now), now)
  const set = (patch: Partial<TenderFilters>) => setF((cur) => ({ ...cur, ...patch }))

  return (
    <div>
      <FilterBar presetLabel={preset && PRESET_LABELS[preset]} onClearPreset={onClearPreset} shown={rows.length} total={tenders.length}>
        <MultiSelect label="Portal" options={PORTALS} value={f.portals} onChange={(portals) => set({ portals })} />
        <MultiSelect label="Domain" options={DOMAINS} value={f.domains} onChange={(domains) => set({ domains })} />
        <MultiSelect label="Status" options={TENDER_STATUSES} value={f.statuses} onChange={(statuses) => set({ statuses })} />
        <Toggle label="Prime match only" checked={f.primeOnly} onChange={(primeOnly) => set({ primeOnly })} />
        <Toggle label="DPIIT only" checked={f.dpiitOnly} onChange={(dpiitOnly) => set({ dpiitOnly })} />
      </FilterBar>
      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="bg-zinc-900/80 text-left text-[11px] font-medium uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-3 py-2 font-medium">Tender / Issuing authority</th>
              <th className="px-3 py-2 font-medium">Portal · Domain</th>
              <th className="px-3 py-2 text-right font-medium">Est. value</th>
              <th className="px-3 py-2 font-medium">Deadline</th>
              <th className="px-3 py-2 font-medium">DPIIT</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/80">
            {rows.map((t) => {
              const closed = Date.parse(t.deadline) <= now.getTime()
              return (
                <tr key={t.id} onClick={() => onEdit(t)} className={cx('cursor-pointer transition-colors hover:bg-zinc-800/40', (closed || t.status === 'Passed') && 'opacity-60')}>
                  <td className="max-w-[380px] px-3 py-2.5">
                    <button type="button" onClick={(e) => { e.stopPropagation(); onEdit(t) }} className="block text-left font-medium text-zinc-100 hover:text-cyan-300 focus-visible:text-cyan-300 focus-visible:outline-none">
                      {t.title}
                    </button>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                      <span>{t.authority}</span>
                      {t.primeContractorMatch && (
                        <Badge tone="violet" title={t.primeContractors ? `Likely primes: ${t.primeContractors}` : 'Pitch as technical subcontractor'}>
                          <Handshake aria-hidden className="size-3" />Prime Contractor Match
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    <div className="text-zinc-300">{t.portal}</div>
                    <div className="text-zinc-500">{t.domain}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-zinc-200">{formatINR(t.estimatedValue)}</td>
                  <td className="px-3 py-2.5"><CountdownBadge deadline={t.deadline} now={now} /></td>
                  <td className="px-3 py-2.5">{t.dpiitExemption ? <Badge tone="emerald">Yes</Badge> : <Badge tone="muted">No</Badge>}</td>
                  <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                    <select
                      aria-label={`Status for ${t.title}`}
                      value={t.status}
                      onChange={(e) => dispatch({ type: 'update', feed: 'tenders', id: t.id, patch: { status: e.target.value as TenderStatus } })}
                      className={cx('rounded-md border bg-zinc-900 px-2 py-1 text-xs focus:outline-none focus-visible:border-cyan-400', STATUS_STYLE[t.status])}
                    >
                      {TENDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              )
            })}
            {!rows.length && (
              <tr><td colSpan={6} className="px-3 py-10 text-center text-sm text-zinc-500">No tenders match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
