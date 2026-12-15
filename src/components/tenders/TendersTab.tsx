import { Handshake } from 'lucide-react'
import { PORTALS, DOMAINS, TENDER_STATUSES } from '../../types'
import type { Tender, TenderStatus } from '../../types'
import type { Action } from '../../state/store'
import { isActiveTender, isDueWithinWeek } from '../../lib/kpis'
import { formatINR } from '../../lib/money'
import { CountdownBadge } from '../CountdownBadge'
import { Badge } from '../ui/Badge'
import { AutoFoundBadge } from '../AutoFoundBadge'
import { MultiSelect } from '../ui/MultiSelect'
import { FilterBar, Toggle } from '../ui/FilterBar'
import { EmptyState } from '../ui/EmptyState'
import { usePaged } from '../ui/usePaged'
import { cx } from '../ui/cx'
import { NotesBadge } from '../NotesBadge'
import { dpiitStatus, webLink } from '../../lib/labels'
import { PRESET_LABELS, type Preset, type TenderFilters } from '../nav'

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
  New: 'text-ink-200 border-ink-700',
  'Subcontracting Outreach': 'text-lilac-200 border-lilac-400/40 bg-lilac-400/5',
  Bidding: 'text-gold-200 border-gold-400/40 bg-gold-400/5',
  Passed: 'text-ink-500 border-ink-800',
}

export function TendersTab({ tenders, filters: f, onFilters, search, preset, now, onOpen, onClearPreset, dispatch, onQuickAdd, onImport }: {
  tenders: Tender[]
  filters: TenderFilters
  onFilters: (f: TenderFilters) => void
  search: string
  preset?: Preset
  now: Date
  onOpen: (t: Tender) => void
  onClearPreset: () => void
  dispatch: (a: Action) => void
  onQuickAdd: () => void
  onImport: () => void
}) {
  const rows = sortTenders(filterTenders(tenders, f, search, preset, now), now)
  const { visible, more } = usePaged(rows, JSON.stringify([f, search, preset]))
  if (!tenders.length) return <EmptyState text="No tenders yet. Add one by hand or import today's research." onQuickAdd={onQuickAdd} onImport={onImport} />
  const set = (patch: Partial<TenderFilters>) => onFilters({ ...f, ...patch })

  return (
    <div>
      <FilterBar presetLabel={preset && PRESET_LABELS[preset]} onClearPreset={onClearPreset} shown={rows.length} total={tenders.length}>
        <MultiSelect label="Portal" options={PORTALS} value={f.portals} onChange={(portals) => set({ portals })} />
        <MultiSelect label="Domain" options={DOMAINS} value={f.domains} onChange={(domains) => set({ domains })} />
        <MultiSelect label="Status" options={TENDER_STATUSES} value={f.statuses} onChange={(statuses) => set({ statuses })} />
        <Toggle label="Prime match only" checked={f.primeOnly} onChange={(primeOnly) => set({ primeOnly })} />
        <Toggle label="DPIIT only" checked={f.dpiitOnly} onChange={(dpiitOnly) => set({ dpiitOnly })} />
      </FilterBar>
      <div className="rounded-lg lg:border lg:border-ink-800">
        {/* Below 1024px each row becomes a card (.cards in index.css). The roles keep it a table for screen readers. */}
        <table role="table" className="cards w-full text-sm">
          <thead role="rowgroup" className="bg-ink-900 text-left text-xs font-medium text-ink-400">
            <tr role="row">
              <th role="columnheader" className="px-3 py-2 font-medium">Tender / Issuing authority</th>
              <th role="columnheader" className="px-3 py-2 font-medium">Portal and domain</th>
              <th role="columnheader" className="px-3 py-2 text-right font-medium">Est. value</th>
              <th role="columnheader" className="px-3 py-2 font-medium">Deadline</th>
              <th role="columnheader" className="px-3 py-2 font-medium">DPIIT</th>
              <th role="columnheader" className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="lg:divide-y lg:divide-ink-800/80">
            {visible.map((t) => {
              const quiet = Date.parse(t.deadline) <= now.getTime() || t.status === 'Passed'
              const source = webLink(t.url)
              const dpiit = dpiitStatus(t)
              return (
                <tr role="row" key={t.id} onClick={() => onOpen(t)} className="cursor-pointer transition-colors hover:bg-ink-800/40">
                  <td role="cell" className="max-w-[380px] px-3 py-2.5 max-lg:max-w-none max-lg:basis-full">
                    <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(t) }} className={cx('block text-left font-medium wrap-anywhere hover:text-gold-300 focus-visible:text-gold-300', quiet ? 'text-ink-400' : 'text-ink-100')}>
                      {t.title}
                    </button>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
                      <span className="wrap-anywhere">{t.authority}</span>
                      {t.source === 'auto' && <AutoFoundBadge />}
                      <NotesBadge record={t} />
                      {t.primeContractorMatch && (
                        <Badge tone="partner" title={t.primeContractors ? `Likely primes: ${t.primeContractors}` : 'Pitch as technical subcontractor'}>
                          <Handshake aria-hidden className="size-3" />Prime Contractor Match
                        </Badge>
                      )}
                      {source && (
                        <a href={source} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} aria-label={`Source for ${t.title}`} className="tap text-gold-300 hover:underline">Source</a>
                      )}
                    </div>
                  </td>
                  <td role="cell" className="px-3 py-2.5 text-xs max-lg:order-5 max-lg:flex max-lg:basis-full max-lg:flex-wrap max-lg:gap-x-3">
                    <div className="text-ink-300">{t.portal}</div>
                    <div className="text-ink-500">{t.domain}</div>
                  </td>
                  <td role="cell" className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink-200 max-lg:order-3">{formatINR(t.estimatedValue)}</td>
                  <td role="cell" className="px-3 py-2.5 max-lg:order-1"><CountdownBadge deadline={t.deadline} now={now} /></td>
                  <td role="cell" className="px-3 py-2.5 max-lg:order-4 max-lg:ml-auto">
                    <Badge tone={dpiit === 'Yes' ? 'positive' : 'muted'}><span className="lg:sr-only">DPIIT:</span> {dpiit}</Badge>
                  </td>
                  <td role="cell" className="px-3 py-2.5 max-lg:order-2 max-lg:ml-auto" onClick={(e) => e.stopPropagation()}>
                    <select
                      aria-label={`Status for ${t.title}`}
                      value={t.status}
                      onChange={(e) => dispatch({ type: 'update', feed: 'tenders', id: t.id, patch: { status: e.target.value as TenderStatus } })}
                      className={cx('tap max-w-full rounded-md border bg-ink-900 px-2 py-1 text-xs focus-visible:border-gold-400', STATUS_STYLE[t.status])}
                    >
                      {TENDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <p className="px-3 py-10 text-center text-sm text-ink-500">No tenders match these filters.</p>}
      </div>
      {more}
    </div>
  )
}
