import type { ButtonHTMLAttributes } from 'react'
import { cx } from './cx'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const V: Record<Variant, string> = {
  primary: 'bg-cyan-400 text-zinc-950 hover:bg-cyan-300 font-semibold',
  secondary: 'bg-zinc-800/80 text-zinc-200 ring-1 ring-inset ring-zinc-700 hover:bg-zinc-700/80',
  ghost: 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100',
  danger: 'bg-red-500/90 text-white hover:bg-red-500 font-semibold',
}

export function Button({ variant = 'secondary', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-50',
        V[variant],
        className,
      )}
    />
  )
}
