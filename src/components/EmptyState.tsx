import type { ReactNode } from 'react'
import { BrandIcon, type BrandIconName } from '@/components/brand/BrandIcon'
import { cn } from '@/lib/cn'

export function EmptyState({ icon, title, body, tone = 'lime', children }: { icon: BrandIconName; title: string; body: string; tone?: 'lime' | 'lilac' | 'plain'; children?: ReactNode }) {
  return (
    <div
      className={cn(
        'relative flex flex-col items-start gap-3 overflow-hidden rounded-card p-6 md:p-8',
        tone === 'lime' && 'bg-lime text-ink',
        tone === 'lilac' && 'bg-lilac text-ink',
        tone === 'plain' && 'bg-surface ring-1 ring-line',
      )}
    >
      <BrandIcon name={icon} className="size-10" />
      <h2 className="font-display text-2xl font-extrabold tracking-brand md:text-3xl">{title}</h2>
      <p className={cn('text-[15px]', tone === 'plain' ? 'text-muted' : 'text-ink/75')}>{body}</p>
      {children}
    </div>
  )
}
