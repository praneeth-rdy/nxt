import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { ListColor } from '@/store/schema'

export const listDot: Record<ListColor, string> = {
  tangerine: 'bg-tangerine',
  lime: 'bg-lime',
  lilac: 'bg-lilac',
  ink: 'bg-ink dark:bg-night-text',
}

export function Chip({ children, className, tone = 'neutral' }: { children: ReactNode; className?: string; tone?: 'neutral' | 'later' | 'accent' | 'done' }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap',
        tone === 'neutral' && 'bg-surface-2 text-muted',
        tone === 'later' && 'bg-lilac text-ink',
        tone === 'done' && 'bg-lime text-ink',
        tone === 'accent' && 'bg-tangerine/12 text-accent',
        className,
      )}
    >
      {children}
    </span>
  )
}
