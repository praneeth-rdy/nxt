import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, pointerWithin, rectIntersection,
  useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { format } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { PageHeader } from '@/components/PageHeader'
import { CheckButton } from '@/components/task/CheckButton'
import { Button } from '@/components/ui/Button'
import { listDot } from '@/components/ui/Chip'
import { doneTask, undoneTask } from '@/lib/actions'
import { addDayKey, formatTime, fromDayKey, todayKey, weekDays, type DayKey } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'
import { tasksForDay, unscheduled } from '@/store/selectors'
import type { Task } from '@/store/schema'
import { useUI } from '@/store/ui'

const TRAY = 'tray'
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length ? hits : rectIntersection(args)
}

export function WeekView() {
  const [anchor, setAnchor] = useState<DayKey>(todayKey())
  const tasks = useData((s) => s.tasks)
  const moveToDay = useData((s) => s.moveToDay)
  const [activeId, setActiveId] = useState<string | null>(null)
  const today = todayKey()
  const days = weekDays(anchor)
  const scroller = useRef<HTMLDivElement>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  )

  // On mobile, start scrolled to today's column.
  useEffect(() => {
    const el = scroller.current?.querySelector<HTMLElement>('[data-today="true"]')
    el?.scrollIntoView({ inline: 'start', block: 'nearest' })
  }, [anchor])

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null)
    if (!over) return
    const target = String(over.id)
    const t = tasks.find((x) => x.id === active.id)
    if (!t) return
    if (target === TRAY) {
      if (t.day) useData.getState().updateTask(t.id, { day: undefined, time: undefined, someday: true, snoozedUntil: undefined })
    } else if (t.day !== target) moveToDay(t.id, target)
  }

  const active = activeId ? tasks.find((t) => t.id === activeId) : undefined
  const tray = unscheduled(tasks)
  const weekOpen = days.reduce((n, d) => n + tasksForDay(tasks, d).filter((t) => !t.done).length, 0)

  return (
    <div className="px-5 pt-2 md:px-8 md:pt-10">
      <PageHeader title="week" kicker={`${format(fromDayKey(days[0]), 'd MMM')} – ${format(fromDayKey(days[6]), 'd MMM')} · ${weekOpen} planned`.toLowerCase()}>
        <div className="flex items-center gap-1.5">
          <Button variant="soft" size="icon" className="size-10" onClick={() => setAnchor(addDayKey(anchor, -7))} aria-label="Previous week">
            <BrandIcon name="next" className="size-4 rotate-180" />
          </Button>
          <Button variant={days.includes(today) ? 'outline' : 'primary'} size="sm" onClick={() => setAnchor(today)} className="h-10">
            this week
          </Button>
          <Button variant="soft" size="icon" className="size-10" onClick={() => setAnchor(addDayKey(anchor, 7))} aria-label="Next week">
            <BrandIcon name="next" className="size-4" />
          </Button>
        </div>
      </PageHeader>

      <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
        <div className="flex flex-col gap-4 2xl:flex-row">
          <div ref={scroller} className="no-scrollbar -mx-5 flex scroll-pl-5 snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-7 md:gap-2 md:overflow-visible md:px-0 2xl:flex-1">
            {days.map((d) => (
              <DayColumn key={d} day={d} tasks={tasksForDay(tasks, d)} isToday={d === today} isPast={d < today} />
            ))}
          </div>
          <Tray tasks={tray} />
        </div>
        <DragOverlay dropAnimation={{ duration: 240, easing: 'cubic-bezier(.3,1.6,.6,1)' }}>{active ? <MiniCard task={active} overlay /> : null}</DragOverlay>
      </DndContext>
    </div>
  )
}

function DayColumn({ day, tasks, isToday, isPast }: { day: DayKey; tasks: Task[]; isToday: boolean; isPast: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: day })
  const addTask = useData((s) => s.addTask)
  const [adding, setAdding] = useState(false)
  const date = fromDayKey(day)
  const open = tasks.filter((t) => !t.done).length

  return (
    <section
      ref={setNodeRef}
      data-today={isToday}
      aria-label={format(date, 'EEEE d MMMM')}
      className={cn(
        'relative flex min-h-[340px] w-[78vw] shrink-0 snap-start flex-col overflow-hidden rounded-card bg-surface ring-1 ring-line transition-[box-shadow,background-color] duration-100 md:w-auto md:min-h-[520px]',
        isOver && 'bg-surface-2 ring-2 ring-tangerine',
        isPast && 'opacity-70',
      )}
    >
      {isToday && <span className="absolute inset-x-0 top-0 h-1.5 bg-tangerine" aria-hidden="true" />}
      <header className="flex items-baseline justify-between px-3.5 pt-4 pb-2">
        <div>
          <p className={cn('text-xs font-semibold lowercase', isToday ? 'text-accent' : 'text-muted')}>{isToday ? 'today' : format(date, 'EEE')}</p>
          <p className="font-display text-2xl font-extrabold tracking-brand">{format(date, 'd')}</p>
        </div>
        {open > 0 && <span className="font-mono text-xs text-muted">{open}</span>}
      </header>
      <div className="flex flex-1 flex-col gap-1.5 px-2 pb-2">
        <AnimatePresence initial={false}>
          {tasks.map((t) => (
            <DraggableCard key={t.id} task={t} />
          ))}
        </AnimatePresence>
        {adding ? (
          <input
            autoFocus
            placeholder="add…"
            aria-label={`Add a task for ${format(date, 'EEEE')}`}
            className="h-10 rounded-[12px] bg-surface-2 px-3 text-sm outline-none focus:ring-2 focus:ring-tangerine"
            onBlur={() => setAdding(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setAdding(false)
              if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                addTask({ title: e.currentTarget.value, day })
                e.currentTarget.value = ''
              }
            }}
          />
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="mt-auto flex h-10 items-center gap-1.5 rounded-[12px] px-2.5 text-sm text-muted opacity-70 hover:bg-surface-2 hover:opacity-100"
          >
            <span className="text-lg leading-none">+</span> add
          </button>
        )}
      </div>
    </section>
  )
}

function Tray({ tasks }: { tasks: Task[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: TRAY })
  return (
    <aside
      ref={setNodeRef}
      className={cn(
        'rounded-card bg-lilac/35 p-3 ring-1 ring-line transition-colors dark:bg-lilac/10 2xl:w-72 2xl:shrink-0',
        isOver && 'ring-2 ring-lilac',
      )}
      aria-label="Not scheduled"
    >
      <h2 className="flex items-center gap-2 px-1 pb-2">
        <BrandIcon name="later" className="size-5" />
        <span className="font-semibold">not scheduled</span>
        <span className="ml-auto font-mono text-xs text-muted">{tasks.length}</span>
      </h2>
      <p className="px-1 pb-3 text-xs text-muted">drag onto a day to plan it. drop here to unplan.</p>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-1">
        <AnimatePresence initial={false}>
          {tasks.map((t) => (
            <DraggableCard key={t.id} task={t} />
          ))}
        </AnimatePresence>
      </div>
    </aside>
  )
}

function DraggableCard({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, disabled: task.done })
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: isDragging ? 0.3 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
      transition={{ duration: 0.32, ease: [0.3, 1.3, 0.6, 1] }}
    >
      <div ref={setNodeRef} {...attributes} {...listeners} className="touch-manipulation">
        <MiniCard task={task} />
      </div>
    </motion.div>
  )
}

function MiniCard({ task, overlay }: { task: Task; overlay?: boolean }) {
  const edit = useUI((s) => s.edit)
  const list = useData((s) => (task.listId ? s.lists.find((l) => l.id === task.listId) : undefined))
  return (
    <div
      onClick={() => edit(task.id)}
      className={cn(
        'group flex cursor-grab items-start gap-2 rounded-[14px] bg-bg p-2.5 text-sm ring-1 ring-line hover:ring-line-strong active:cursor-grabbing',
        overlay && 'rotate-2 bg-surface shadow-[0_18px_40px_-14px_rgb(21_19_26/0.45)] ring-2 ring-tangerine',
      )}
    >
      <CheckButton
        checked={task.done}
        onToggle={() => (task.done ? undoneTask(task.id) : doneTask(task.id))}
        label={task.done ? `Mark "${task.title}" not done` : `Mark "${task.title}" done`}
        className="-m-2.5 size-10 [&>span]:size-5"
      />
      <div className="min-w-0 flex-1">
        <p className={cn('leading-snug font-medium hyphens-auto [overflow-wrap:anywhere]', task.done && 'text-muted line-through')}>{task.title}</p>
        {(task.time || list || task.priority > 0) && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            {task.time && <span className="font-mono">{formatTime(task.time)}</span>}
            {list && <span className={cn('size-2 rounded-full', listDot[list.color])} title={list.name} />}
            {task.priority > 0 && <BrandIcon name="priority" className="size-3" />}
          </p>
        )}
      </div>
    </div>
  )
}
