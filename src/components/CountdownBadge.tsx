import { useEffect, useState } from 'react'
import { countdown, type Tone } from '../lib/dates'
import { Badge, type BadgeTone } from './ui/Badge'
import { Clock, AlarmClock } from 'lucide-react'

export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

const TONE: Record<Tone, BadgeTone> = { closed: 'muted', red: 'danger', amber: 'warning', neutral: 'neutral' }

export const formatIst = (iso: string, withTime = true) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  })

export function CountdownBadge({ deadline, now }: { deadline: string; now: Date }) {
  const { label, tone } = countdown(deadline, now)
  return (
    <Badge tone={TONE[tone]} title={`Deadline: ${formatIst(deadline)} IST`} className="tabular-nums">
      {tone === 'red' ? <AlarmClock aria-hidden className="size-3" /> : tone !== 'closed' && <Clock aria-hidden className="size-3" />}
      {label}
    </Badge>
  )
}
