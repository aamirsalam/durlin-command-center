const LAKH = 1e5
const CRORE = 1e7

const round1 = (n: number) => Math.round(n * 10) / 10
const oneDecimal = (n: number) => round1(n).toLocaleString('en-IN')

export function formatINR(value: number | null): string {
  if (value == null) return 'Not disclosed'
  // 99,99,999 would round up to "100 L".
  if (value >= CRORE || round1(value / LAKH) >= 100) return `₹${oneDecimal(value / CRORE)} Cr`
  if (value >= LAKH) return `₹${oneDecimal(value / LAKH)} L`
  return `₹${value.toLocaleString('en-IN')}`
}

/** null for blank input, NaN for anything unparsable. */
export function parseINR(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null
  if (typeof input === 'number') return input
  const s = input.trim().toLowerCase().replace(/^(₹|rs\.?|inr)\s*/, '').replace(/\s*\/-$/, '').trim()
  if (!s) return null
  // Plain digits, Indian grouping (45,00,000) or Western grouping (4,500,000).
  const m = s.match(/^(\d+|\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(\.\d+)?\s*(l|lakhs?|lacs?|cr|crores?)?$/)
  if (!m) return NaN
  const n = Number(m[1].replace(/,/g, '') + (m[2] ?? ''))
  const unit = m[3]
  if (!unit) return n
  return Math.round(n * (unit.startsWith('c') ? CRORE : LAKH))
}
