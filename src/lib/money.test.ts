import { formatINR, parseINR } from './money'

test('formatINR', () => {
  expect(formatINR(null)).toBe('Not disclosed')
  expect(formatINR(85000)).toBe('₹85,000')
  expect(formatINR(4500000)).toBe('₹45 L')
  expect(formatINR(4550000)).toBe('₹45.5 L')
  expect(formatINR(24000000)).toBe('₹2.4 Cr')
})

test('parseINR accepts Indian formats', () => {
  expect(parseINR('45 L')).toBe(4500000)
  expect(parseINR('2.4cr')).toBe(24000000)
  expect(parseINR('₹45,00,000')).toBe(4500000)
  expect(parseINR(4500000)).toBe(4500000)
  expect(parseINR('  ')).toBeNull()
  expect(parseINR(null)).toBeNull()
  expect(parseINR('abc')).toBeNaN()
})

test('formatINR treats undefined like null (I-1)', () => {
  expect(formatINR(undefined as unknown as null)).toBe('Not disclosed')
})

test('parseINR handles portal-style amounts', () => {
  expect(parseINR('₹45,00,000/-')).toBe(4500000)
  expect(parseINR('Rs. 45,00,000.00/-')).toBe(4500000)
  expect(parseINR('45 Lacs')).toBe(4500000)
  expect(parseINR('45 lac')).toBe(4500000)
  expect(parseINR('4,500,000')).toBe(4500000)
  expect(parseINR('1,2,3')).toBeNaN()
  expect(parseINR('45,00,0000')).toBeNaN()
})

test('formatINR rounds up to a crore and groups large crores', () => {
  expect(formatINR(9999999)).toBe('₹1 Cr')
  expect(formatINR(9990000)).toBe('₹99.9 L')
  expect(formatINR(999999999999)).toBe('₹1,00,000 Cr')
  expect(formatINR(0)).toBe('₹0')
})
