import { motion } from 'motion/react'
import { CHECK_D, CHEVRON_D } from './Logo'
import { cn } from '@/lib/cn'

const POP = [0.3, 1.6, 0.6, 1] as const

/**
 * The brand idea in one component: the next chevron bends into a check when done.
 * Tile goes Tangerine → Lime, path morphs chevron → check with the pop easing.
 */
export function ChevronMorph({ done, className, tile = true }: { done: boolean; className?: string; tile?: boolean }) {
  return (
    <svg viewBox="2 2 44 44" className={cn('overflow-visible', className)} aria-hidden="true">
      {tile && (
        <motion.rect
          x="2" y="2" width="44" height="44" rx="13"
          initial={false}
          animate={{ fill: done ? '#C8F560' : '#FF5A1F', scale: done ? [1, 1.12, 1] : 1 }}
          transition={{ duration: 0.24, ease: POP }}
          style={{ transformOrigin: 'center', transformBox: 'fill-box' }}
        />
      )}
      <motion.path
        initial={false}
        animate={{ d: done ? CHECK_D : CHEVRON_D }}
        transition={{ duration: 0.24, ease: POP }}
        fill="none" stroke="#15131A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  )
}
