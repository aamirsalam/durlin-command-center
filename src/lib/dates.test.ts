import { parseDate, countdown, isEventPast, eventTiming } from './dates'

test('parseDate: day-first numeric, IST default, date-only defaults', () => {
  expect(parseDate('15/12/2026', 'deadline')).toBe('2026-12-15T11:30:00.000Z')
  expect(parseDate('15/12/2026', 'event')).toBe('2026-12-14T18:30:00.000Z')
  expect(parseDate('15-12-2026 14:30', 'deadline')).toBe('2026-12-15T09:00:00.000Z')
  expect(parseDate('15.12.2026', 'deadline')).toBe('2026-12-15T11:30:00.000Z')
})

test('parseDate: ISO with and without offset', () => {
  expect(parseDate('2026-12-15', 'deadline')).toBe('2026-12-15T11:30:00.000Z')
  expect(parseDate('2026-12-15T15:00', 'deadline')).toBe('2026-12-15T09:30:00.000Z')
  expect(parseDate('2026-12-15T15:00Z', 'deadline')).toBe('2026-12-15T15:00:00.000Z')
  expect(parseDate('2026-12-15T15:00:00.000Z', 'deadline')).toBe('2026-12-15T15:00:00.000Z')
})

test('parseDate: month names and invalid dates', () => {
  expect(parseDate('15 Dec 2026', 'deadline')).toBe('2026-12-15T11:30:00.000Z')
  expect(parseDate('12/31/2026', 'deadline')).toBeNull()
  expect(parseDate('31/02/2026', 'deadline')).toBeNull()
  expect(parseDate('soon', 'deadline')).toBeNull()
})

test('countdown tones and labels', () => {
  const now = new Date('2026-12-10T00:00:00Z')
  expect(countdown('2026-12-09T23:00:00Z', now)).toEqual({ label: 'Closed', tone: 'closed' })
  expect(countdown('2026-12-10T05:20:00Z', now)).toEqual({ label: '5h 20m', tone: 'red' })
  expect(countdown('2026-12-12T04:00:00Z', now)).toEqual({ label: '2d 4h', tone: 'red' })
  expect(countdown('2026-12-15T06:00:00Z', now)).toEqual({ label: '5d', tone: 'amber' })
  expect(countdown('2026-12-22T00:00:00Z', now)).toEqual({ label: '12d', tone: 'neutral' })
})

test('an event saved without a time lasts until the end of its day in IST', () => {
  const e = { date: '2026-12-14T18:30:00.000Z' } // 15 Dec, 00:00 IST
  expect(isEventPast(e, new Date('2026-12-15T05:00:00Z'))).toBe(false)
  expect(isEventPast(e, new Date('2026-12-15T18:29:00Z'))).toBe(false)
  expect(isEventPast(e, new Date('2026-12-15T18:31:00Z'))).toBe(true)
})

test('a multi-day event stays upcoming through its last day', () => {
  const e = { date: '2026-12-13T18:30:00.000Z', endDate: '2026-12-15T18:30:00.000Z' } // 14 to 16 Dec
  expect(eventTiming(e, new Date('2026-12-16T12:00:00Z'))).toEqual({ label: 'On now', soon: true })
  expect(eventTiming(e, new Date('2026-12-16T19:00:00Z'))).toBeNull()
})

test('event timing counts calendar days, not hours', () => {
  const at = (iso: string) => eventTiming({ date: '2026-12-19T18:30:00.000Z' }, new Date(iso))?.label // 20 Dec
  expect(at('2026-12-20T10:00:00Z')).toBe('Today')
  expect(at('2026-12-19T18:00:00Z')).toBe('Tomorrow')
  expect(at('2026-12-15T05:00:00Z')).toBe('In 5 days')
})
