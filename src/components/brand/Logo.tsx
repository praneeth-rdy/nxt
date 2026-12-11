import lockupLight from '@brand/logo/svg/nxt-lockup-light.svg?url'
import lockupDark from '@brand/logo/svg/nxt-lockup-dark.svg?url'
import { cn } from '@/lib/cn'

/** The nxt lockup (tile + wordmark). Swaps to the dark-background version in dark mode. */
export function Lockup({ className }: { className?: string }) {
  return (
    <span className={cn('inline-block', className)}>
      <img src={lockupLight} alt="nxt" width={357} height={120} className="h-full w-auto dark:hidden" draggable={false} />
      <img src={lockupDark} alt="" width={357} height={120} className="hidden h-full w-auto dark:block" draggable={false} />
    </span>
  )
}

export const CHEVRON_D = 'M19.5 14 L30 24 L19.5 34'
export const CHECK_D = 'M14 25 L21 32 L34 16'

/** The app icon as inline SVG: Tangerine tile + Ink chevron. `variant` gives the Night and Done versions. */
export function AppIcon({ variant = 'tangerine', className }: { variant?: 'tangerine' | 'night' | 'done'; className?: string }) {
  const tile = variant === 'night' ? '#15131A' : variant === 'done' ? '#C8F560' : '#FF5A1F'
  const stroke = variant === 'night' ? '#FF5A1F' : '#15131A'
  return (
    <svg viewBox="2 2 44 44" className={className} aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="13" fill={tile} />
      <path d={variant === 'done' ? CHECK_D : CHEVRON_D} fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The big cropped chevron used as a graphic device on colored fields (20–30% opacity). */
export function CroppedChevron({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('pointer-events-none absolute', className)} aria-hidden="true">
      <path d="M18 12 L31 24 L18 36" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
