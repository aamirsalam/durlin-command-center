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
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800">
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
              active === feed ? 'border-cyan-400 text-zinc-50' : 'border-transparent text-zinc-400 hover:text-zinc-200',
            )}
          >
            <Icon aria-hidden className="hidden size-4 sm:block" />
            {label}
            <span className={cx('rounded px-1.5 text-[11px] tabular-nums', active === feed ? 'bg-cyan-400/15 text-cyan-300' : 'bg-zinc-800 text-zinc-400')}>{counts[feed]}</span>
          </button>
        ))}
      </div>
      <label className="relative mb-2 block w-full sm:w-64">
        <span className="sr-only">Search {active}</span>
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-zinc-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={`Search ${active}…`}
          className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 pl-8 pr-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:border-cyan-400/60"
        />
      </label>
    </div>
  )
}
