import { motion } from 'motion/react'
import { Link } from 'react-router'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { computeStreak } from '@/lib/streak'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'

export function StreakBadge({ className }: { className?: string }) {
  const doneLog = useData((s) => s.doneLog)
  const { current, doneToday } = computeStreak(doneLog)
  return (
    <Link
      to="/streak"
      className={cn('inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-3 ring-1 ring-line hover:ring-line-strong', className)}
      aria-label={`Streak: ${current} days`}
    >
      <motion.span key={current} initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}>
        <BrandIcon name="streak" className={cn('size-5', !doneToday && 'opacity-50 grayscale')} />
      </motion.span>
      <span className="font-mono text-sm font-medium">{current}</span>
    </Link>
  )
}
