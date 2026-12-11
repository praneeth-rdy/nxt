import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { ChevronMorph } from '@/components/brand/ChevronMorph'
import { CroppedChevron } from '@/components/brand/Logo'
import { copy } from '@/lib/copy'
import { computeStreak } from '@/lib/streak'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'

const SPRING = [0.3, 1.3, 0.6, 1] as const
const POP = [0.3, 1.6, 0.6, 1] as const
const DOTS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2
  return { x: Math.cos(a), y: Math.sin(a), c: ['#FF5A1F', '#CDB8FF', '#15131A'][i % 3], d: 0.9 + (i % 4) * 0.12 }
})

/** "all cleared." A flat Lime field, the chevron bends into a check, dots burst. Tap or wait to dismiss. */
export function Celebration() {
  const at = useUI((s) => s.celebration)
  const end = useUI((s) => s.endCelebration)
  const doneLog = useData((s) => s.doneLog)
  const [morph, setMorph] = useState(false)

  useEffect(() => {
    if (!at) return
    setMorph(false)
    const m = setTimeout(() => setMorph(true), 380)
    const t = setTimeout(end, 2400)
    return () => {
      clearTimeout(m)
      clearTimeout(t)
    }
  }, [at, end])

  const { current } = computeStreak(doneLog)

  return (
    <AnimatePresence>
      {at > 0 && (
        <motion.div
          key={at}
          role="status"
          aria-live="polite"
          onClick={end}
          className="fixed inset-0 z-[65] grid cursor-pointer place-items-center overflow-hidden bg-lime text-ink"
          initial={{ clipPath: 'circle(0% at 50% 60%)' }}
          animate={{ clipPath: 'circle(150% at 50% 60%)' }}
          exit={{ opacity: 0, transition: { duration: 0.24, ease: [0.2, 0.8, 0.3, 1] } }}
          transition={{ duration: 0.5, ease: [0.2, 0.8, 0.3, 1] }}
        >
          <CroppedChevron className="-right-[25%] top-1/2 h-[120%] -translate-y-1/2 text-ink opacity-15" />
          <div className="relative flex flex-col items-center px-6 text-center">
            <div className="relative">
              {DOTS.map((d, i) => (
                <motion.span
                  key={i}
                  className="absolute top-1/2 left-1/2 -mt-2 -ml-2 size-4 rounded-full"
                  style={{ background: d.c }}
                  initial={{ x: 0, y: 0, scale: 0 }}
                  animate={morph ? { x: d.x * 150 * d.d, y: d.y * 150 * d.d, scale: [0, 1.2, 0], opacity: [1, 1, 0] } : {}}
                  transition={{ duration: 0.8, ease: [0.2, 0.8, 0.3, 1] }}
                />
              ))}
              <motion.div initial={{ scale: 0, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ duration: 0.32, delay: 0.12, ease: POP }}>
                <ChevronMorph done={morph} className="size-32 md:size-40" />
              </motion.div>
            </div>
            <motion.h2
              className="mt-10 font-display text-6xl leading-[0.95] font-extrabold tracking-brand md:text-8xl"
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.32, delay: 0.5, ease: SPRING }}
            >
              {copy.emptyNext.title}
            </motion.h2>
            <motion.p
              className="mt-4 text-lg text-ink/75"
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.32, delay: 0.62, ease: SPRING }}
            >
              {current > 1 ? `that’s today done. ${copy.streakLine(current)}` : 'that’s today done.'}
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
