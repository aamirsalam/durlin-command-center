import { FileStack, Send, AlarmClock, CalendarCheck, type LucideIcon } from 'lucide-react'
import type { Kpis } from '../lib/kpis'
import type { TabFilter } from './nav'
import { cx } from './ui/cx'

type Card = { key: keyof Kpis; label: string; hint: string; icon: LucideIcon; target: TabFilter }

const CARDS: Card[] = [
  { key: 'activeTenders', label: 'Active Tenders', hint: 'Open and not passed', icon: FileStack, target: { tab: 'tenders', preset: 'active' } },
  { key: 'pitchesSent', label: 'Subcontracting Pitches Sent', hint: 'Prime contractor outreach', icon: Send, target: { tab: 'tenders', preset: 'pitches' } },
  { key: 'deadlinesUnder7d', label: 'Upcoming Deadlines', hint: 'Closing in < 7 days', icon: AlarmClock, target: { tab: 'tenders', preset: 'deadlinesUnder7d' } },
  { key: 'scheduledMeetings', label: 'Scheduled Meetings', hint: 'With leads, upcoming', icon: CalendarCheck, target: { tab: 'leads', preset: 'meetings' } },
]

export function KpiBar({ kpis, onSelect }: { kpis: Kpis; onSelect: (f: TabFilter) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map(({ key, label, hint, icon: Icon, target }) => {
        const urgent = key === 'deadlinesUnder7d' && kpis[key] > 0
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect(target)}
            className={cx(
              'group flex items-start justify-between rounded-xl border bg-zinc-900/60 p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400',
              urgent ? 'border-amber-400/40 hover:border-amber-400/70' : 'border-zinc-800 hover:border-cyan-400/40',
            )}
          >
            <span>
              <span className="block text-xs font-medium text-zinc-400">{label}</span>
              <span className={cx('mt-1.5 block text-3xl font-semibold tabular-nums tracking-tight', urgent ? 'text-amber-300' : 'text-zinc-50')}>{kpis[key]}</span>
              <span className="mt-1 block text-[11px] text-zinc-500">{hint}</span>
            </span>
            <span className={cx('grid size-8 place-items-center rounded-lg ring-1 ring-inset', urgent ? 'bg-amber-400/10 text-amber-300 ring-amber-400/25' : 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/20')}>
              <Icon aria-hidden className="size-4" />
            </span>
          </button>
        )
      })}
    </div>
  )
}
