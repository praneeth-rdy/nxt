import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { useEffect } from 'react'

/** Counts to `value` with the brand spring. Used for streaks and progress. */
export function AnimatedNumber({ value, className, from }: { value: number; className?: string; from?: number }) {
  const mv = useMotionValue(from ?? value)
  const text = useTransform(mv, (v) => Math.round(v).toString())
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) {
      mv.set(value)
      return
    }
    const c = animate(mv, value, { duration: Math.min(0.9, 0.3 + Math.abs(value - mv.get()) * 0.04), ease: [0.2, 0.8, 0.3, 1] })
    return () => c.stop()
  }, [value, mv, reduced])
  return <motion.span className={className}>{text}</motion.span>
}
