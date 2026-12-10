import type { ReactNode } from 'react'
import { cx } from './cx'

export type BadgeTone = 'neutral' | 'muted' | 'positive' | 'warning' | 'danger' | 'partner'

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-ink-800/80 text-ink-300 ring-ink-700/60',
  muted: 'bg-ink-900 text-ink-500 ring-ink-800',
  positive: 'bg-sea-400/10 text-sea-300 ring-sea-400/25',
  warning: 'bg-apricot-400/10 text-apricot-300 ring-apricot-400/30',
  danger: 'bg-rose-500/20 text-rose-200 ring-rose-400/50',
  partner: 'bg-lilac-400/10 text-lilac-300 ring-lilac-400/25',
}

export function Badge({ tone = 'neutral', children, className, title }: { tone?: BadgeTone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset', TONES[tone], className)}>
      {children}
    </span>
  )
}
