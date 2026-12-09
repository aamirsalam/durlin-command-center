import type { SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cx } from './cx'

export function Select({ options, className, placeholder, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { options: readonly string[]; placeholder?: string }) {
  return (
    <span className={cx('relative inline-flex', className)}>
      <select
        {...rest}
        className="w-full appearance-none rounded-md border border-zinc-700/80 bg-zinc-900 py-1 pl-2 pr-7 text-xs text-zinc-200 hover:border-zinc-600 focus:border-cyan-400/60 focus:outline-none"
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-zinc-500" />
    </span>
  )
}
