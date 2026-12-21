import { useEffect, useRef, useState } from 'react'

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * A number that counts to its new value when it changes, instead of swapping.
 * The first value shows at once, and screen readers only hear the final value.
 */
export function CountUp({ value, ms = 500 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    from.current = value
    if (start === value || reduced() || typeof requestAnimationFrame === 'undefined') return setShown(value)
    const t0 = performance.now()
    let frame = requestAnimationFrame(function step() {
      const p = Math.min(1, Math.max(0, (performance.now() - t0) / ms))
      const eased = 1 - (1 - p) ** 3
      setShown(Math.round(start + (value - start) * eased))
      if (p < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, ms])
  return (
    <>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{value}</span>
    </>
  )
}
