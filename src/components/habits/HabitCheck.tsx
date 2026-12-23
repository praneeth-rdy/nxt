import { motion } from 'motion/react'
import { useRef } from 'react'
import { CHECK_D } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'

const POP = [0.3, 1.6, 0.6, 1] as const
const LONG_PRESS_MS = 450

/**
 * One habit's mark for a day.
 * Target 1: a plain check (tap toggles).
 * Target > 1: a ring that fills per check, with n/T inside. Tap adds one; long-press (or right-click) takes one back.
 */
export function HabitCheck({
  count,
  need,
  label,
  dismissed = false,
  onAdd,
  onRemove,
  onUndismiss,
}: {
  count: number
  need: number
  label: string
  /** Given up on for today: a Tangerine box with a minus, like a check but missed. Tapping it takes that back. */
  dismissed?: boolean
  onAdd: () => void
  onRemove: () => void
  onUndismiss?: () => void
}) {
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; long: boolean }>({ long: false })
  const done = need > 0 ? count >= need : count > 0
  const single = need <= 1

  const start = () => {
    press.current.long = false
    clearTimeout(press.current.timer)
    press.current.timer = setTimeout(() => {
      press.current.long = true
      if (count > 0 && !dismissed) onRemove()
    }, LONG_PRESS_MS)
  }
  const cancel = () => clearTimeout(press.current.timer)

  const r = 19
  const c = 2 * Math.PI * r
  const progress = need > 0 ? Math.min(1, count / need) : count > 0 ? 1 : 0

  return (
    <button
      type="button"
      aria-label={label}
      {...(single && !dismissed ? { role: 'checkbox', 'aria-checked': done } : {})}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => {
        e.preventDefault()
        cancel()
        if (!press.current.long && count > 0) onRemove()
        press.current.long = true
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (press.current.long) {
          press.current.long = false
          return
        }
        if (dismissed) onUndismiss?.()
        else if (single && done) onRemove()
        else onAdd()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Backspace' || e.key === '-' || e.key === 'Delete') {
          e.preventDefault()
          if (count > 0) onRemove()
        }
      }}
      className="group/check relative -m-1 grid size-14 shrink-0 touch-manipulation place-items-center rounded-full select-none [-webkit-touch-callout:none]"
    >
      {dismissed && !done ? (
        <motion.span
          className="grid size-7 place-items-center rounded-check border-2 border-ink/15 bg-tangerine dark:border-tangerine"
          initial={false}
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 0.24, ease: POP }}
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <motion.path d="M3.5 8h9" fill="none" stroke="#15131A" strokeWidth="3" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.2, ease: 'easeOut' }} />
          </svg>
        </motion.span>
      ) : single ? (
        <motion.span
          className={cn(
            'grid size-7 place-items-center rounded-check border-2 transition-colors duration-100',
            done ? 'border-ink/15 bg-lime dark:border-lime' : 'border-line-strong group-hover/check:border-tangerine',
          )}
          animate={done ? { scale: [1, 1.25, 1] } : { scale: 1 }}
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
              animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            />
          </svg>
        </motion.span>
      ) : (
        <motion.span className="relative grid size-12 place-items-center" animate={done ? { scale: [1, 1.12, 1] } : { scale: 1 }} transition={{ duration: 0.26, ease: POP }}>
          <svg viewBox="0 0 48 48" className="absolute inset-0 size-12 -rotate-90" aria-hidden="true">
            <circle cx="24" cy="24" r={r} fill={done ? 'var(--nxt-lime)' : 'none'} stroke="var(--line-strong)" strokeWidth="4" className="transition-[fill] duration-150" />
            <motion.circle
              cx="24"
              cy="24"
              r={r}
              fill="none"
              stroke={done ? 'var(--nxt-lime)' : 'var(--partly)'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={c}
              initial={false}
              animate={{ strokeDashoffset: c * (1 - progress) }}
              transition={{ duration: 0.28, ease: [0.3, 1.3, 0.6, 1] }}
            />
          </svg>
          <span className={cn('relative font-mono text-[12px] font-medium tabular-nums', done ? 'text-ink' : 'text-fg')}>
            {count}/{need}
          </span>
        </motion.span>
      )}
    </button>
  )
}
