import { FileStack, Send, AlarmClock, CalendarCheck, type LucideIcon } from 'lucide-react'
import type { Kpis } from '../lib/kpis'
import type { TabFilter } from './nav'
import { cx } from './ui/cx'
import { CountUp } from './ui/CountUp'

type Card = { key: keyof Kpis; label: string; hint: string; icon: LucideIcon; target: TabFilter }

const CARDS: Card[] = [
  { key: 'activeTenders', label: 'Active tenders', hint: 'Still open, not marked Passed', icon: FileStack, target: { tab: 'tenders', preset: 'active' } },
  { key: 'pitchesSent', label: 'Subcontracting outreach', hint: 'Tenders you are pitching to a prime', icon: Send, target: { tab: 'tenders', preset: 'pitches' } },
  { key: 'deadlinesUnder7d', label: 'Upcoming deadlines', hint: 'Closing within 7 days', icon: AlarmClock, target: { tab: 'tenders', preset: 'deadlinesUnder7d' } },
  { key: 'scheduledMeetings', label: 'Scheduled meetings', hint: 'Upcoming meetings with leads', icon: CalendarCheck, target: { tab: 'leads', preset: 'meetings' } },
]

export function KpiBar({ kpis, onSelect }: { kpis: Kpis; onSelect: (f: TabFilter) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
      {CARDS.map(({ key, label, hint, icon: Icon, target }) => {
        const urgent = key === 'deadlinesUnder7d' && kpis[key] > 0
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect(target)}
            className={cx(
              'press group flex min-h-11 min-w-0 cursor-pointer items-start justify-between gap-2 rounded-xl border bg-ink-900/70 px-3 py-2 text-left active:bg-ink-800 sm:p-4',
              urgent ? 'border-apricot-400/40 hover:border-apricot-400/70' : 'border-ink-800 hover:border-gold-400/40',
            )}
          >
            <span className="min-w-0 max-sm:flex max-sm:w-full max-sm:items-center max-sm:justify-between max-sm:gap-2">
              <span className="block text-xs font-medium text-ink-400">{label}</span>
              <span className={cx('kpi-figure block font-display text-2xl font-medium leading-none sm:mt-2 sm:text-4xl', urgent ? 'text-apricot-300' : 'text-ink-50')}><CountUp value={kpis[key]} /></span>
              <span className="mt-1 hidden text-[11px] sm:block text-ink-500">{hint}</span>
            </span>
            <span className={cx('hidden size-8 shrink-0 place-items-center sm:grid rounded-lg ring-1 ring-inset', urgent ? 'bg-apricot-400/10 text-apricot-300 ring-apricot-400/25' : 'bg-gold-400/10 text-gold-300 ring-gold-400/20')}>
              <Icon aria-hidden className="size-4" />
            </span>
          </button>
        )
      })}
    </div>
  )
}
