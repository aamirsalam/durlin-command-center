import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Search, FileText, Building2, CalendarDays } from 'lucide-react'
import type { Feed } from '../types'
import { PANEL_ID, tabId } from './nav'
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
  const list = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState<{ x: number; w: number; moved: boolean } | null>(null)
  useLayoutEffect(() => {
    const el = list.current
    if (!el) return
    const place = () => {
      const tab = el.querySelector<HTMLElement>('[aria-selected="true"]')
      if (!tab?.offsetWidth) return setLine(null)
      setLine((was) => ({ x: tab.offsetLeft, w: tab.offsetWidth, moved: was !== null }))
    }
    place()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(place)
    ro.observe(el)
    return () => ro.disconnect()
  }, [active, counts])

  const onKey = (e: KeyboardEvent) => {
    const at = TABS.findIndex((t) => t.feed === active)
    const to = { ArrowRight: (at + 1) % TABS.length, ArrowLeft: (at + TABS.length - 1) % TABS.length, Home: 0, End: TABS.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    onChange(TABS[to].feed)
    document.getElementById(tabId(TABS[to].feed))?.focus()
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-800">
      <div ref={list} role="tablist" aria-label="Feeds" onKeyDown={onKey} className="relative flex gap-0.5">
        {TABS.map(({ feed, label, icon: Icon }) => (
          <button
            key={feed}
            id={tabId(feed)}
            aria-controls={PANEL_ID}
            tabIndex={active === feed ? 0 : -1}
            role="tab"
            type="button"
            aria-selected={active === feed}
            onClick={() => onChange(feed)}
            className={cx(
              'tap -mb-px flex shrink-0 items-center gap-2 border-b-2 px-2.5 py-2.5 sm:px-3 text-sm transition-[color] duration-150',
              active === feed ? (line ? 'border-transparent text-ink-50' : 'border-gold-400 text-ink-50') : 'border-transparent text-ink-400 hover:text-ink-200',
            )}
          >
            <Icon aria-hidden className="hidden size-4 sm:block" />
            {label}
            <span className={cx('rounded px-1.5 text-[11px] tabular-nums', active === feed ? 'bg-gold-400/15 text-gold-300' : 'bg-ink-800 text-ink-400')}>{counts[feed]}</span>
          </button>
        ))}
        {line && (
          <span
            aria-hidden
            className="tab-indicator"
            style={{ transform: `translateX(${line.x}px) scaleX(${line.w / 100})`, transitionDuration: line.moved ? undefined : '0s' }}
          />
        )}
      </div>
      <label className="relative mb-2 block w-full sm:w-64">
        <span className="sr-only">Search {active}</span>
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={`Search ${active}…`}
          className="tap w-full rounded-lg border border-ink-800 bg-ink-900 py-1.5 pl-8 pr-2 text-sm text-ink-200 placeholder:text-ink-500 focus:border-gold-400/60"
        />
      </label>
    </div>
  )
}
