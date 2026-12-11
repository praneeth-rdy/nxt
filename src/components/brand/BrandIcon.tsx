import type { ComponentProps, FC } from 'react'
import { cn } from '@/lib/cn'

type SvgComponent = FC<ComponentProps<'svg'> & { title?: string }>

const modules = import.meta.glob<SvgComponent>('../../../brand/icons/svg/*.svg', { query: '?react', import: 'default', eager: true })

export type BrandIconName =
  | 'calendar' | 'cleared' | 'done' | 'later' | 'lists' | 'next-card' | 'next' | 'priority'
  | 'quick-add' | 'reminder' | 'settings' | 'streak' | 'swipe-done' | 'swipe-later' | 'today' | 'widget'

const icons = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [path.split('/').pop()!.replace('.svg', ''), mod]),
) as Record<BrandIconName, SvgComponent>

// Pure line icons follow the text color. Icons with a state-color fill keep their Ink stroke,
// because text on Tangerine, Lime and Lilac is always Ink.
const LINE_ONLY = new Set<BrandIconName>(['calendar', 'lists', 'next', 'reminder', 'settings', 'today', 'widget'])

export function BrandIcon({ name, className, label }: { name: BrandIconName; className?: string; label?: string }) {
  const Icon = icons[name]
  return (
    <Icon
      className={cn('size-5 shrink-0', className)}
      {...(LINE_ONLY.has(name) ? { stroke: 'currentColor' } : {})}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      title={label}
      focusable="false"
    />
  )
}
