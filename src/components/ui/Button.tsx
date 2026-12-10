import type { ButtonHTMLAttributes } from 'react'
import { cx } from './cx'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const V: Record<Variant, string> = {
  primary: 'bg-gold-400 text-ink-950 hover:bg-gold-300 font-semibold',
  secondary: 'bg-ink-800/80 text-ink-200 ring-1 ring-inset ring-ink-700 hover:bg-ink-700/80',
  ghost: 'text-ink-400 hover:bg-ink-800 hover:text-ink-100',
  danger: 'bg-rose-400 text-ink-950 hover:bg-rose-300 font-semibold',
}

export function Button({ variant = 'secondary', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'press inline-flex shrink-0 cursor-pointer items-center whitespace-nowrap justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50',
        V[variant],
        className,
      )}
    />
  )
}
