import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { computeStreak } from '@/lib/streak'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'

export function StreakBadge({ className }: { className?: string }) {
  const doneLog = useData((s) => s.doneLog)
  const { current, doneToday } = computeStreak(doneLog)
  const prev = useRef(current)
  const [bump, setBump] = useState(0)

  // When the streak goes up (first done of the day), pop the flame and float a +1.
  useEffect(() => {
    if (current > prev.current) setBump(Date.now())
    prev.current = current
  }, [current])

  return (
    <Link
      to="/streak"
      className={cn('relative inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-3 ring-1 ring-line hover:ring-line-strong', className)}
      aria-label={`Streak: ${current} days`}
    >
      <motion.span
        key={bump}
        initial={bump ? { scale: 0.3, rotate: -25 } : false}
        animate={{ scale: [null, 1.35, 1], rotate: 0 }}
        transition={{ duration: 0.4, ease: [0.3, 1.6, 0.6, 1] }}
      >
        <BrandIcon name="streak" className={cn('size-5 transition-[filter,opacity] duration-300', !doneToday && 'opacity-50 grayscale')} />
      </motion.span>
      <span className="relative font-mono text-sm font-medium">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={current}
            className="inline-block"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}
          >
            {current}
          </motion.span>
        </AnimatePresence>
      </span>
      <AnimatePresence>
        {bump > 0 && (
          <motion.span
            key={bump}
            className="pointer-events-none absolute -top-1 right-1 font-mono text-xs font-medium text-accent"
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -18, opacity: [0, 1, 0] }}
            transition={{ duration: 1, ease: [0.2, 0.8, 0.3, 1] }}
            onAnimationComplete={() => setBump(0)}
          >
            +1
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  )
}
