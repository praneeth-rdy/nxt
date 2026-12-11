import { motion } from 'motion/react'
import { CHECK_D } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'

const POP = [0.3, 1.6, 0.6, 1] as const

export function CheckButton({ checked, onToggle, label, className }: { checked: boolean; onToggle: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className={cn('group/check -m-3 grid size-12 shrink-0 place-items-center rounded-full', className)}
    >
      <motion.span
        className={cn(
          'grid size-6 place-items-center rounded-check border-2 transition-colors duration-100',
          checked ? 'border-ink/15 bg-lime dark:border-lime' : 'border-line-strong group-hover/check:border-tangerine',
        )}
        animate={checked ? { scale: [1, 1.25, 1] } : { scale: 1 }}
        transition={{ duration: 0.24, ease: POP }}
      >
        <svg viewBox="10 12 28 24" className="size-4" aria-hidden="true">
          <motion.path
            d={CHECK_D}
            fill="none"
            stroke="#15131A"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          />
        </svg>
      </motion.span>
    </button>
  )
}
