const IST_OFFSET_MIN = 330
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

export type DateKind = 'deadline' | 'event'

/** Builds a UTC ISO string from IST wall-clock parts; null if the calendar date doesn't exist. */
function fromIst(y: number, mo: number, d: number, h: number, mi: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null
  const probe = new Date(Date.UTC(y, mo - 1, d))
  if (probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return null
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - IST_OFFSET_MIN * 60_000).toISOString()
}

/** Parses a date as spec §8.3a: day-first numerics, no timezone = IST, date-only deadline = 17:00 IST, event = 00:00 IST. */
export function parseDate(input: string, kind: DateKind): string | null {
  const s = input.trim()
  const defH = kind === 'deadline' ? 17 : 0

  // ISO with explicit offset / Z: trust the engine.
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const t = Date.parse(s)
    return Number.isNaN(t) ? null : new Date(t).toISOString()
  }
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2})?)?$/)
  if (m) return fromIst(+m[1], +m[2], +m[3], m[4] ? +m[4] : defH, m[5] ? +m[5] : 0)

  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/)
  if (m) return fromIst(+m[3], +m[2], +m[1], m[4] ? +m[4] : defH, m[5] ? +m[5] : 0)

  m = s.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/i)
  if (m) {
    const mo = MONTHS.indexOf(m[2].toLowerCase()) + 1
    if (!mo) return null
    return fromIst(+m[3], mo, +m[1], m[4] ? +m[4] : defH, m[5] ? +m[5] : 0)
  }
  return null
}

/** IST calendar date (YYYY-MM-DD) of a UTC ISO instant. */
export function istDate(iso: string): string {
  return new Date(Date.parse(iso) + IST_OFFSET_MIN * 60_000).toISOString().slice(0, 10)
}

/** Value for <input type="datetime-local"> showing the instant in IST. */
export function toIstInput(iso: string): string {
  return new Date(Date.parse(iso) + IST_OFFSET_MIN * 60_000).toISOString().slice(0, 16)
}

export type Tone = 'closed' | 'red' | 'amber' | 'neutral'

export function countdown(deadlineIso: string, now: Date): { label: string; tone: Tone } {
  const ms = Date.parse(deadlineIso) - now.getTime()
  if (ms <= 0) return { label: 'Closed', tone: 'closed' }
  const mins = Math.floor(ms / 60_000)
  const hours = Math.floor(mins / 60)
  const days = Math.floor(hours / 24)
  if (hours < 24) return { label: `${hours}h ${mins % 60}m`, tone: 'red' }
  if (hours <= 72) return { label: `${days}d ${hours % 24}h`, tone: 'red' }
  if (hours <= 7 * 24) return { label: `${days}d`, tone: 'amber' }
  return { label: `${days}d`, tone: 'neutral' }
}

/** True once the event's last day is over in IST. An event today is never past, even one saved without a time. */
export const isEventPast = (e: { date: string; endDate?: string }, now: Date) =>
  istDate(e.endDate ?? e.date) < istDate(now.toISOString())

/** How far off an upcoming event is, in IST calendar days. */
export function eventTiming(e: { date: string; endDate?: string }, now: Date): { label: string; soon: boolean } | null {
  if (isEventPast(e, now)) return null
  const days = Math.round((Date.parse(istDate(e.date)) - Date.parse(istDate(now.toISOString()))) / 86_400_000)
  const label = days < 0 ? 'On now' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`
  return { label, soon: days <= 3 }
}
