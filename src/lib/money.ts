const LAKH = 1e5
const CRORE = 1e7

const oneDecimal = (n: number) => String(Math.round(n * 10) / 10)

export function formatINR(value: number | null): string {
  if (value == null) return 'Not disclosed'
  if (value >= CRORE) return `₹${oneDecimal(value / CRORE)} Cr`
  if (value >= LAKH) return `₹${oneDecimal(value / LAKH)} L`
  return `₹${value.toLocaleString('en-IN')}`
}

/** null for blank input, NaN for anything unparsable. */
export function parseINR(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null
  if (typeof input === 'number') return input
  const s = input.trim().toLowerCase().replace(/^₹|^rs\.?|^inr/, '').replace(/,/g, '').trim()
  if (!s) return null
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(l|lakh|lakhs|lac|cr|crore|crores)?$/)
  if (!m) return NaN
  const n = Number(m[1])
  const unit = m[2]
  if (!unit) return n
  return Math.round(n * (unit.startsWith('c') ? CRORE : LAKH))
}
