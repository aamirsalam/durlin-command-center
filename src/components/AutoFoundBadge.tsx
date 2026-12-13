import { Radar } from 'lucide-react'
import { Badge } from './ui/Badge'

/** Marks a record the daily search agent added, so it gets checked before anyone acts on it. */
export function AutoFoundBadge() {
  return (
    <Badge tone="neutral" title="Added by the daily search. Check the source before acting on it.">
      <Radar aria-hidden className="size-3" />Auto-found
    </Badge>
  )
}
