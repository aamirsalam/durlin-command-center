import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { EventItem } from '../../types'
import type { Action } from '../../state/store'
import { EmptyState } from '../ui/EmptyState'
import { EventCard } from './EventCard'
import { cx } from '../ui/cx'

export function EventsTab({ events, search, now, onEdit, dispatch, onQuickAdd, onImport }: {
  events: EventItem[]
  search: string
  now: Date
  onEdit: (e: EventItem) => void
  dispatch: (a: Action) => void
  onQuickAdd: () => void
  onImport: () => void
}) {
  const [showPast, setShowPast] = useState(false)
  if (!events.length) return <EmptyState text="No events yet. Add a mixer or vendor meet you plan to attend." onQuickAdd={onQuickAdd} onImport={onImport} />

  const q = search.trim().toLowerCase()
  const matches = events.filter((e) => !q || [e.name, e.location, e.organizer ?? '', e.targetAudience].some((s) => s.toLowerCase().includes(q)))
  const byDate = (a: EventItem, b: EventItem) => Date.parse(a.date) - Date.parse(b.date)
  const isPast = (e: EventItem) => Date.parse(e.endDate ?? e.date) < now.getTime()
  const upcoming = matches.filter((e) => !isPast(e)).sort(byDate)
  const past = matches.filter(isPast).sort((a, b) => byDate(b, a))
  const grid = 'grid gap-3 md:grid-cols-2 xl:grid-cols-3'

  return (
    <div className="space-y-4 pt-3">
      {upcoming.length ? (
        <div className={grid}>{upcoming.map((e) => <EventCard key={e.id} event={e} now={now} onEdit={onEdit} dispatch={dispatch} />)}</div>
      ) : (
        <p className="py-8 text-center text-sm text-zinc-500">{q ? 'No upcoming events match your search.' : 'No upcoming events.'}</p>
      )}
      {past.length > 0 && (
        <div>
          <button type="button" aria-expanded={showPast} onClick={() => setShowPast((s) => !s)} className="flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-200">
            <ChevronRight aria-hidden className={cx('size-3.5 transition-transform', showPast && 'rotate-90')} />
            Past events ({past.length})
          </button>
          {showPast && <div className={cx(grid, 'mt-3')}>{past.map((e) => <EventCard key={e.id} event={e} now={now} onEdit={onEdit} dispatch={dispatch} />)}</div>}
        </div>
      )}
    </div>
  )
}
