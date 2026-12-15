import { dpiitStatus, needsCheck, signalOf, webLink } from './labels'

test('DPIIT is "Not confirmed" until someone knows', () => {
  expect(dpiitStatus({ source: 'manual' })).toBe('Not confirmed')
  expect(dpiitStatus({ source: 'auto', dpiitExemption: false })).toBe('Not confirmed')
  expect(dpiitStatus({ source: 'auto', dpiitExemption: false, dpiitConfirmed: true })).toBe('No')
  expect(dpiitStatus({ source: 'import', dpiitExemption: false })).toBe('No')
  expect(dpiitStatus({ source: 'auto', dpiitExemption: true })).toBe('Yes')
})

test('contractors filed under Other are recognised', () => {
  expect(signalOf({ signalType: 'Other', signalDetail: 'Government contractor: lowest bidder for the Navy' })).toBe('Government contractor')
  expect(signalOf({ signalType: 'Other', signalDetail: 'Hiring' })).toBe('Other')
  expect(signalOf({ signalType: 'Cloud Migration', signalDetail: 'Government contractor' })).toBe('Cloud Migration')
})

test('notes that need checking are flagged', () => {
  expect(needsCheck({ notes: 'P2 (provisional). Eligibility not confirmed.' })).toBe(true)
  expect(needsCheck({ notes: 'P1. LLP allowed.' })).toBe(false)
  expect(needsCheck({})).toBe(false)
})

test('only web addresses become links', () => {
  expect(webLink('https://gem.gov.in/x')).toBe('https://gem.gov.in/x')
  expect(webLink('javascript:alert(1)')).toBeUndefined()
  expect(webLink('not a link')).toBeUndefined()
})
