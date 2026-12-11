import { animate, AnimatePresence, motion, useIsPresent, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { format } from 'date-fns'
import { useEffect, useRef, useState } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { CheckPop } from '@/components/brand/CheckPop'
import { ChevronMorph } from '@/components/brand/ChevronMorph'
import { CroppedChevron } from '@/components/brand/Logo'
import { AnimatedNumber } from '@/components/AnimatedNumber'
import { Button } from '@/components/ui/Button'
import { Kbd } from '@/components/ui/Kbd'
import { doneTask } from '@/lib/actions'
import { copy } from '@/lib/copy'
import { formatTime, relativeDayLabel, todayKey } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'
import { doneOn, laterGroups, nextQueue } from '@/store/selectors'
import type { Task } from '@/store/schema'
import { useUI } from '@/store/ui'

const SPRING = [0.3, 1.3, 0.6, 1] as const
const SWIPE = [0.2, 0.8, 0.3, 1] as const
const THRESHOLD = 120

export function NextView() {
  const tasks = useData((s) => s.tasks)
  const queue = nextQueue(tasks)
  const current = queue[0]
  const doneToday = doneOn(tasks, todayKey()).length
  const total = queue.length + doneToday
  const [pop, setPop] = useState(false)
  const now = new Date()

  const celebrate = () => {
    setPop(true)
    setTimeout(() => setPop(false), 700)
  }

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col px-5 pt-2 md:pt-10">
      <header className="flex items-end justify-between pb-5">
        <div>
          <p className="font-mono text-xs tracking-wide text-muted">{format(now, 'EEE d MMM').toLowerCase()}</p>
          <h1 className="font-display text-3xl font-extrabold tracking-brand md:text-4xl">{copy.greeting(now)}</h1>
        </div>
        {total > 0 && <Progress done={doneToday} total={total} />}
      </header>

      <div className="relative min-h-[360px] flex-1 md:max-h-[520px]">
        <AnimatePresence mode="popLayout" initial={false}>
          {current ? (
            <NextCard key={current.id} task={current} onDone={celebrate} />
          ) : (
            <EmptyCard key="empty" />
          )}
        </AnimatePresence>
      </div>

      {queue.length > 1 && (
        <section className="pt-8" aria-label="After this">
          <p className="pb-2 font-mono text-[11px] tracking-wider text-muted uppercase">after this</p>
          <ul className="grid gap-1">
            {queue.slice(1, 4).map((t, i) => (
              <motion.li
                key={t.id}
                layout
                className="flex items-center gap-3 py-1.5 text-[15px]"
                style={{ opacity: 1 - i * 0.25 }}
                transition={{ duration: 0.32, ease: SPRING }}
              >
                <BrandIcon name="next" className="size-4 text-muted" />
                <span className="truncate">{t.title}</span>
                {t.time && <span className="ml-auto font-mono text-xs text-muted">{formatTime(t.time)}</span>}
              </motion.li>
            ))}
          </ul>
          {queue.length > 4 && <p className="pt-1 pl-7 font-mono text-xs text-muted">+{queue.length - 4} more</p>}
        </section>
      )}
      <CheckPop show={pop} />
    </div>
  )
}

function Progress({ done, total }: { done: number; total: number }) {
  const r = 16
  const c = 2 * Math.PI * r
  const all = done === total
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-right font-mono text-xs leading-tight text-muted">
        <AnimatedNumber value={done} className="text-fg" />/{total}
        <br />
        done
      </span>
      <svg viewBox="0 0 40 40" className="size-10 -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="5" className="stroke-line-strong" />
        <motion.circle
          cx="20" cy="20" r={r} fill="none" strokeWidth="5" strokeLinecap="round"
          stroke={all ? '#C8F560' : '#FF5A1F'}
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - done / total) }}
          transition={{ duration: 0.32, ease: SPRING }}
        />
      </svg>
    </div>
  )
}

function NextCard({ task, onDone }: { task: Task; onDone: () => void }) {
  const askLater = useUI((s) => s.askLater)
  const edit = useUI((s) => s.edit)
  const list = useData((s) => (task.listId ? s.lists.find((l) => l.id === task.listId) : undefined))
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-300, 0, 300], [-8, 0, 8])
  const limeOpacity = useTransform(x, [0, THRESHOLD], [0, 1])
  const lilacOpacity = useTransform(x, [-THRESHOLD, 0], [1, 0])
  const [morph, setMorph] = useState(false)
  const busy = useRef(false)
  const ref = useRef<HTMLDivElement>(null)
  // While animating out, the old card is still mounted: hide it from assistive tech and input.
  const present = useIsPresent()

  const complete = async (fromSwipe: boolean) => {
    if (busy.current) return
    busy.current = true
    setMorph(true)
    onDone()
    // tapped or keyed: let the chevron bend into a check before the card leaves
    if (!fromSwipe) await new Promise((r) => setTimeout(r, 260))
    await animate(x, (ref.current?.offsetWidth ?? 400) * 1.4, { duration: 0.26, ease: SWIPE })
    doneTask(task.id)
  }

  const later = () => {
    if (busy.current) return
    busy.current = true
    animate(x, -(ref.current?.offsetWidth ?? 400) * 0.35, { duration: 0.26, ease: SWIPE })
    askLater(task.id, () => {
      busy.current = false
      animate(x, 0, { duration: 0.32, ease: SPRING })
    })
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > THRESHOLD || info.velocity.x > 700) complete(true)
    else if (info.offset.x < -THRESHOLD || info.velocity.x < -700) later()
    else animate(x, 0, { duration: 0.32, ease: SPRING })
  }

  // Once per session, if nothing happens for a moment, nudge the card to hint that it swipes.
  useEffect(() => {
    if (sessionStorage.getItem('nxt:hinted')) return
    const t = setTimeout(async () => {
      if (busy.current || x.get() !== 0 || !present) return
      sessionStorage.setItem('nxt:hinted', '1')
      await animate(x, 36, { duration: 0.26, ease: SWIPE })
      await animate(x, -20, { duration: 0.24, ease: SWIPE })
      await animate(x, 0, { duration: 0.32, ease: SPRING })
    }, 2600)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard: → / D done, ← / L later, E edit
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!present) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (document.querySelector('[role="dialog"]')) return
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, [contenteditable]')) return
      const k = e.key.toLowerCase()
      if (k === 'arrowright' || k === 'd') complete(false)
      else if (k === 'arrowleft' || k === 'l') later()
      else if (k === 'e' || k === 'enter') edit(task.id)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const fromEarlier = task.day && task.day < todayKey()

  return (
    <motion.div
      ref={ref}
      aria-hidden={!present || undefined}
      inert={!present}
      className="absolute inset-0 flex flex-col"
      initial={{ scale: 0.9, y: 28, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ duration: 0.32, ease: SPRING }}
    >
      <motion.article
        drag="x"
        dragElastic={0.6}
        dragConstraints={{ left: 0, right: 0 }}
        dragMomentum={false}
        onDragEnd={onDragEnd}
        style={{ x, rotate, touchAction: 'pan-y' }}
        whileDrag={{ cursor: 'grabbing' }}
        onDoubleClick={() => edit(task.id)}
        className="relative flex flex-1 cursor-grab flex-col overflow-hidden rounded-card bg-tangerine p-6 text-ink select-none md:p-8"
        aria-label={`Next: ${task.title}`}
        aria-roledescription="next task card"
      >
        {/* state fields that fade in while dragging */}
        <motion.div className="absolute inset-0 bg-lime" style={{ opacity: morph ? 1 : limeOpacity }} aria-hidden="true" />
        <motion.div className="absolute inset-0 bg-lilac" style={{ opacity: lilacOpacity }} aria-hidden="true" />
        <CroppedChevron className="-right-[22%] top-1/2 h-[120%] -translate-y-1/2 text-ink opacity-[0.22]" />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-ink px-3 py-1 font-mono text-[11px] font-medium tracking-wide text-oat">next</span>
            {list && (
              <span className="rounded-full border-2 border-ink/80 px-2.5 py-0.5 text-xs font-semibold">
                {list.emoji} {list.name}
              </span>
            )}
            {task.time && <span className="font-mono text-sm font-medium">{formatTime(task.time)}</span>}
            {fromEarlier && <span className="text-xs font-semibold text-ink/60">{relativeDayLabel(task.day!)}</span>}
          </div>
          <ChevronMorph done={morph} className="size-11 shrink-0" />
        </div>

        <div className="relative mt-auto">
          <h2
            className={cn(
              'font-display leading-[0.98] font-extrabold tracking-brand break-words lowercase',
              task.title.length > 60 ? 'text-3xl md:text-4xl' : task.title.length > 28 ? 'text-4xl md:text-5xl' : 'text-5xl md:text-6xl',
            )}
          >
            {task.title}
          </h2>
          {task.notes && <p className="mt-3 line-clamp-2 max-w-[85%] text-[15px] text-ink/75">{task.notes}</p>}
          {task.priority > 0 && (
            <p className="mt-3 flex items-center gap-1 text-sm font-semibold">
              <BrandIcon name="priority" className="size-4" /> {task.priority === 2 ? 'top priority' : 'important'}
            </p>
          )}
        </div>

        <div className="relative mt-6 flex items-center justify-between font-mono text-xs text-ink/70">
          <span className="flex items-center gap-1.5">
            <BrandIcon name="swipe-later" className="size-5" /> later
          </span>
          <span className="hidden md:inline">drag or use the keys</span>
          <span className="flex items-center gap-1.5">
            done <BrandIcon name="swipe-done" className="size-5" />
          </span>
        </div>
      </motion.article>

      <div className="flex items-center gap-2 pt-4">
        <Button variant="later" size="lg" className="flex-1 justify-center" onClick={later}>
          <BrandIcon name="later" className="size-5" /> later
          <Kbd className="hidden border-ink/25 text-ink/60 md:inline-grid">←</Kbd>
        </Button>
        <Button variant="soft" size="icon" className="size-14" onClick={() => edit(task.id)} aria-label="Edit task">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20h4L19 9l-4-4L4 16z" />
          </svg>
        </Button>
        <Button variant="done" size="lg" className="flex-[1.4] justify-center" onClick={() => complete(false)}>
          <BrandIcon name="done" className="size-5" /> done
          <Kbd className="hidden border-ink/25 text-ink/60 md:inline-grid">→</Kbd>
        </Button>
      </div>
    </motion.div>
  )
}

function EmptyCard() {
  const tasks = useData((s) => s.tasks)
  const openQuickAdd = useUI((s) => s.openQuickAdd)
  const groups = laterGroups(tasks)
  const tonight = groups.find((g) => g.key === 'tonight')?.tasks.length ?? 0
  const pullable = groups.flatMap((g) => g.tasks)[0]
  const bringBack = useData((s) => s.bringBack)

  return (
    <motion.div
      className="absolute inset-0 flex flex-col"
      initial={{ scale: 0.9, y: 28, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: SPRING }}
    >
      <div className="relative flex flex-1 flex-col overflow-hidden rounded-card bg-lime p-6 text-ink md:p-8">
        <CroppedChevron className="-right-[22%] top-1/2 h-[120%] -translate-y-1/2 text-ink opacity-[0.18]" />
        <BrandIcon name="cleared" className="relative size-14" />
        <div className="relative mt-auto">
          <h2 className="font-display text-5xl leading-[0.98] font-extrabold tracking-brand md:text-6xl">{copy.emptyNext.title}</h2>
          <p className="mt-3 text-base text-ink/75">{copy.emptyNext.body}</p>
          {tonight > 0 && <p className="mt-2 font-mono text-xs text-ink/60">{tonight} coming back tonight</p>}
        </div>
      </div>
      <div className="flex gap-2 pt-4">
        <Button variant="primary" size="lg" className="flex-1 justify-center" onClick={() => openQuickAdd()}>
          <BrandIcon name="quick-add" className="size-5" /> add the next thing
        </Button>
        {pullable && (
          <Button variant="soft" size="lg" className="justify-center" onClick={() => bringBack(pullable.id)} title={`Bring back “${pullable.title}”`}>
            pull one from later
          </Button>
        )}
      </div>
    </motion.div>
  )
}
