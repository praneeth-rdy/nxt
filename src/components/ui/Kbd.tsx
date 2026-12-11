import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn('inline-grid h-5 min-w-5 place-items-center rounded-md border border-line-strong px-1 font-mono text-[11px] leading-none text-muted', className)}>
      {children}
    </kbd>
  )
}
