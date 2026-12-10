import { Search, FileText, Building2, CalendarDays } from 'lucide-react'
import type { Feed } from '../types'
import { cx } from './ui/cx'

const TABS: { feed: Feed; label: string; icon: typeof FileText }[] = [
  { feed: 'tenders', label: 'Tenders', icon: FileText },
  { feed: 'leads', label: 'Leads', icon: Building2 },
  { feed: 'events', label: 'Events', icon: CalendarDays },
]

export function FeedTabs({ active, counts, onChange, search, onSearch }: {
  active: Feed
  counts: Record<Feed, number>
  onChange: (f: Feed) => void
  search: string
  onSearch: (s: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-800">
      <div role="tablist" aria-label="Feeds" className="flex gap-0.5">
        {TABS.map(({ feed, label, icon: Icon }) => (
          <button
            key={feed}
            role="tab"
            type="button"
            aria-selected={active === feed}
            onClick={() => onChange(feed)}
            className={cx(
              '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-2.5 py-2.5 sm:px-3 text-sm transition-colors',
              active === feed ? 'border-gold-400 text-ink-50' : 'border-transparent text-ink-400 hover:text-ink-200',
            )}
          >
            <Icon aria-hidden className="hidden size-4 sm:block" />
            {label}
            <span className={cx('rounded px-1.5 text-[11px] tabular-nums', active === feed ? 'bg-gold-400/15 text-gold-300' : 'bg-ink-800 text-ink-400')}>{counts[feed]}</span>
          </button>
        ))}
      </div>
      <label className="relative mb-2 block w-full sm:w-64">
        <span className="sr-only">Search {active}</span>
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={`Search ${active}…`}
          className="w-full rounded-lg border border-ink-800 bg-ink-900 py-1.5 pl-8 pr-2 text-sm text-ink-200 placeholder:text-ink-500 focus:border-gold-400/60"
        />
      </label>
    </div>
  )
}
