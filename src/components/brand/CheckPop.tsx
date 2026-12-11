import { AnimatePresence, motion } from 'motion/react'
import { CHECK_D } from './Logo'

const POP = [0.3, 1.6, 0.6, 1] as const
const DOTS = [
  { x: -46, y: -30, c: '#FF5A1F' },
  { x: 46, y: -30, c: '#CDB8FF' },
  { x: -40, y: 32, c: '#CDB8FF' },
  { x: 42, y: 30, c: '#FF5A1F' },
  { x: 0, y: -52, c: '#C8F560' },
  { x: 0, y: 50, c: '#C8F560' },
]

/** Celebration burst: Lime tile with a check pops in, confetti dots fly out. Mirrors brand/animation/nxt-check-pop.svg. */
export function CheckPop({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[60] grid place-items-center"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          aria-hidden="true"
        >
          <div className="relative size-24">
            {DOTS.map((d, i) => (
              <motion.span
                key={i}
                className="absolute top-1/2 left-1/2 -mt-1.5 -ml-1.5 size-3 rounded-full"
                style={{ background: d.c }}
                initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                animate={{ x: d.x * 1.6, y: d.y * 1.6, scale: [0, 1.2, 0.6], opacity: [0, 1, 0] }}
                transition={{ duration: 0.6, delay: 0.08, ease: [0.2, 0.8, 0.3, 1] }}
              />
            ))}
            <motion.svg
              viewBox="2 2 44 44"
              className="size-24"
              initial={{ scale: 0, rotate: -16 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration: 0.24, ease: POP }}
            >
              <rect x="2" y="2" width="44" height="44" rx="13" fill="#C8F560" />
              <motion.path
                d={CHECK_D}
                fill="none" stroke="#15131A" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.2, delay: 0.1, ease: 'easeOut' }}
              />
            </motion.svg>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
