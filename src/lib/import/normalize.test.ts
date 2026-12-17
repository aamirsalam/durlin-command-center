import { normalizeRow } from './normalize'

test('tender row: canonical enums, IST date, INR, booleans, no defaults for user-owned', () => {
  const r = normalizeRow('tenders', { title: 'X', authority: 'KSITM', portal: 'gem', domain: 'bi dashboards', deadline: '15/12/2026', estimatedValue: '45 L', dpiitExemption: 'Yes' }, 2)
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect(r.record).toMatchObject({ portal: 'GeM', domain: 'BI Dashboards', deadline: '2026-12-15T11:30:00.000Z', estimatedValue: 4500000, dpiitExemption: true })
  expect('status' in r.record).toBe(false)
})

test('missing required field is rejected with row and field name', () => {
  const r = normalizeRow('tenders', { title: 'X', portal: 'GeM', domain: 'BI Dashboards', deadline: '15/12/2026' }, 2)
  expect(r).toMatchObject({ ok: false, row: 2 })
  if (!r.ok) expect(r.reason).toMatch(/authority/)
})

test('bad enum and out-of-range score are rejected', () => {
  const bad = normalizeRow('tenders', { title: 'X', authority: 'A', portal: 'eProc', domain: 'BI Dashboards', deadline: '15/12/2026' }, 3)
  expect(bad.ok).toBe(false)
  if (!bad.ok) expect(bad.reason).toMatch(/portal/)
  expect(normalizeRow('leads', { company: 'C', city: 'Kochi', signalType: 'Other', priorityScore: '140' }, 4).ok).toBe(false)
})

test('unparsable money and dates are rejected', () => {
  expect(normalizeRow('tenders', { title: 'X', authority: 'A', portal: 'GeM', domain: 'BI Dashboards', deadline: 'soon' }, 5).ok).toBe(false)
  expect(normalizeRow('tenders', { title: 'X', authority: 'A', portal: 'GeM', domain: 'BI Dashboards', deadline: '15/12/2026', estimatedValue: 'lots' }, 5).ok).toBe(false)
})

test('blank optional fields are omitted', () => {
  const r = normalizeRow('leads', { company: 'C', city: 'kochi', signalType: 'Other', priorityScore: 50, contactEmail: '' }, 2)
  expect(r.ok).toBe(true)
  if (r.ok) {
    expect('contactEmail' in r.record).toBe(false)
    expect(r.record.city).toBe('Kochi')
  }
})

test('event checklist from pipe-separated string', () => {
  const r = normalizeRow('events', { name: 'M', date: '20/12/2026', location: 'Kochi', targetAudience: 'CIOs', checklist: 'Deck|Pitch' }, 2)
  expect(r.ok).toBe(true)
  if (r.ok && 'checklist' in r.record) {
    expect(r.record.checklist!.map(({ text, done }) => ({ text, done }))).toEqual([{ text: 'Deck', done: false }, { text: 'Pitch', done: false }])
  }
})

test('exported fields pass through for exact round-trip', () => {
  const item = { id: 'c1', text: 'Deck', done: true }
  const r = normalizeRow('events', { id: 'e1', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z', source: 'manual', name: 'M', date: '2026-12-20T03:30:00.000Z', location: 'Kochi', targetAudience: 'CIOs', checklist: [item], attending: true }, 2)
  expect(r.ok).toBe(true)
  if (r.ok) expect(r.record).toMatchObject({ id: 'e1', createdAt: '2026-12-01T00:00:00.000Z', source: 'manual', checklist: [item], attending: true })
})

test('links must be web addresses', () => {
  const row = { title: 'T', authority: 'A', portal: 'GeM', domain: 'BI Dashboards', deadline: '2026-12-30' }
  expect(normalizeRow('tenders', { ...row, url: 'https://gem.gov.in/x' }, 1)).toMatchObject({ ok: true, record: { url: 'https://gem.gov.in/x' } })
  expect(normalizeRow('tenders', { ...row, url: 'gem.gov.in/x' }, 1)).toMatchObject({ ok: true, record: { url: 'https://gem.gov.in/x' } })
  expect(normalizeRow('tenders', { ...row, url: 'javascript:alert(1)' }, 1)).toMatchObject({ ok: false, reason: expect.stringContaining('web link') })
})

test('support and cloud operations hiring is a lead signal the daily search can send', () => {
  const r = normalizeRow('leads', { company: 'C', city: 'Kochi', signalType: 'support/cloud ops hiring', priorityScore: 60 }, 2)
  expect(r.ok).toBe(true)
  if (r.ok) expect(r.record).toMatchObject({ signalType: 'Support/Cloud Ops Hiring' })
})

test('IT manpower, website and IT operations work are tender domains', () => {
  for (const domain of ['IT Manpower', 'Website & Hosting', 'IT Operations & Support']) {
    const r = normalizeRow('tenders', { title: 'X', authority: 'A', portal: 'GeM', domain: domain.toLowerCase(), deadline: '15/12/2026' }, 2)
    expect(r.ok && r.record.domain).toBe(domain)
  }
})
