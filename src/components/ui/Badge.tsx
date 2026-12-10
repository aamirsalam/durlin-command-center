import type { ReactNode } from 'react'
import { cx } from './cx'

export type BadgeTone = 'neutral' | 'cyan' | 'emerald' | 'amber' | 'red' | 'muted' | 'violet'

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-zinc-800/80 text-zinc-300 ring-zinc-700/60',
  muted: 'bg-zinc-900 text-zinc-500 ring-zinc-800',
  cyan: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
  emerald: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
  amber: 'bg-amber-400/10 text-amber-300 ring-amber-400/30',
  red: 'bg-red-500/10 text-red-300 ring-red-500/30',
  violet: 'bg-violet-400/10 text-violet-300 ring-violet-400/25',
}

export function Badge({ tone = 'neutral', children, className, title }: { tone?: BadgeTone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset', TONES[tone], className)}>
      {children}
    </span>
  )
}
