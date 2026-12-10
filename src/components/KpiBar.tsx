import { FileStack, Send, AlarmClock, CalendarCheck, type LucideIcon } from 'lucide-react'
import type { Kpis } from '../lib/kpis'
import type { TabFilter } from './nav'
import { cx } from './ui/cx'

type Card = { key: keyof Kpis; label: string; hint: string; icon: LucideIcon; target: TabFilter }

const CARDS: Card[] = [
  { key: 'activeTenders', label: 'Active tenders', hint: 'Still open, not marked Passed', icon: FileStack, target: { tab: 'tenders', preset: 'active' } },
  { key: 'pitchesSent', label: 'Subcontracting pitches sent', hint: 'Prime contractor outreach', icon: Send, target: { tab: 'tenders', preset: 'pitches' } },
  { key: 'deadlinesUnder7d', label: 'Upcoming deadlines', hint: 'Closing within 7 days', icon: AlarmClock, target: { tab: 'tenders', preset: 'deadlinesUnder7d' } },
  { key: 'scheduledMeetings', label: 'Scheduled meetings', hint: 'Upcoming meetings with leads', icon: CalendarCheck, target: { tab: 'leads', preset: 'meetings' } },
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
              'press group flex cursor-pointer items-start justify-between rounded-xl border bg-ink-900/70 p-4 text-left',
              urgent ? 'border-apricot-400/40 hover:border-apricot-400/70' : 'border-ink-800 hover:border-gold-400/40',
            )}
          >
            <span>
              <span className="block text-xs font-medium text-ink-400">{label}</span>
              <span className={cx('kpi-figure mt-2 block font-display text-4xl font-medium leading-none', urgent ? 'text-apricot-300' : 'text-ink-50')}>{kpis[key]}</span>
              <span className="mt-1 block text-[11px] text-ink-500">{hint}</span>
            </span>
            <span className={cx('grid size-8 place-items-center rounded-lg ring-1 ring-inset', urgent ? 'bg-apricot-400/10 text-apricot-300 ring-apricot-400/25' : 'bg-gold-400/10 text-gold-300 ring-gold-400/20')}>
              <Icon aria-hidden className="size-4" />
            </span>
          </button>
        )
      })}
    </div>
  )
}
