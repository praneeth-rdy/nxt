import { format, getDaysInMonth } from 'date-fns'
import { useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { checkHabit } from '@/lib/actions'
import { cn } from '@/lib/cn'
import { dayKey, fromDayKey, todayKey, WEEK_ORDER, weekdayLabel, type DayKey } from '@/lib/dates'
import { countOn, dismissedOn, habitStatus, needFor, ruleFor, type HabitStatus } from '@/lib/habits'
import { useData } from '@/store/data'
import type { Habit } from '@/store/schema'
import { cellLabel, statusFill } from './status'

/** Days of a month as day keys. `month` is any day in it. */
export function monthDays(month: DayKey): DayKey[] {
  const first = fromDayKey(month)
  first.setDate(1)
  return Array.from({ length: getDaysInMonth(first) }, (_, i) => dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1)))
}

function Cell({ habit, day, today, onPick, size = 'sm' }: { habit: Habit; day: DayKey; today: DayKey; onPick: (day: DayKey) => void; size?: 'sm' | 'lg' }) {
  const count = useData((s) => countOn(s.habitDays, habit.id, day))
  const dismissed = useData((s) => dismissedOn(s.habitDays, habit.id, day))
  const status = habitStatus(habit, count, day, today, dismissed)
  const label = cellLabel(habit, day, count, status, dismissed)
  const editable = status !== 'blank' && status !== 'none'
  const isToday = day === today
  // Big calendar shows the date; the matrix cells stay plain colour (labels carry the detail for screen readers).
  const text = size === 'lg' ? fromDayKey(day).getDate() : null
  return (
    <button
      type="button"
      disabled={!editable}
      title={label}
      aria-label={label}
      onClick={() => onPick(day)}
      className={cn(
        'grid place-items-center rounded-[6px] font-mono font-medium transition-transform duration-100 enabled:active:scale-90 disabled:cursor-default',
        size === 'sm' ? 'size-7 text-[11px]' : 'aspect-square w-full rounded-[10px] text-sm',
        statusFill[status],
        status === 'blank' && size === 'lg' && 'text-muted/60',
        isToday && 'outline-2 outline-offset-1 outline-tangerine',
      )}
    >
      {text}
    </button>
  )
}

export function Legend({ showNone = false }: { showNone?: boolean }) {
  const items: [HabitStatus, string][] = [
    ['green', 'done'],
    ['amber', 'partly'],
    ['red', 'missed'],
    ['pending', 'not yet'],
    ...(showNone ? ([['none', 'not scheduled']] as [HabitStatus, string][]) : []),
  ]
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map(([s, l]) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={cn('size-4 rounded-[4px]', statusFill[s])} aria-hidden="true" />
          {l}
        </li>
      ))}
    </ul>
  )
}

/** Every habit × every day of the month. Names stay put while the days scroll sideways. */
export function MonthMatrix({ habits, month, onPick, onOpen }: { habits: Habit[]; month: DayKey; onPick: (habitId: string, day: DayKey) => void; onOpen: (habitId: string) => void }) {
  const today = todayKey()
  const days = monthDays(month)
  const scroller = useRef<HTMLDivElement>(null)
  const names = useRef<HTMLTableCellElement>(null)
  const todayHead = useRef<HTMLTableCellElement>(null)

  // On load (and when coming back to this month) start the days at today, just right of the habit names.
  useLayoutEffect(() => {
    const box = scroller.current
    const head = todayHead.current
    if (!box || !head || !names.current) return
    box.scrollLeft = 0
    const gap = 4 // border-spacing-1
    const x = head.getBoundingClientRect().left - box.getBoundingClientRect().left
    box.scrollLeft = Math.max(0, x - names.current.offsetWidth - gap)
  }, [month])

  return (
    <div ref={scroller} className="relative overflow-x-auto pb-2 [scrollbar-width:thin]">
      <table className="border-separate border-spacing-1">
        <caption className="sr-only">{format(fromDayKey(month), 'MMMM yyyy')}: each habit by day</caption>
        <thead>
          <tr>
            <th ref={names} scope="col" className="sticky left-0 z-10 bg-bg" />
            {days.map((d) => (
              <th key={d} ref={d === today ? todayHead : undefined} scope="col" className={cn('w-7 font-mono text-[10px] font-normal text-muted', d === today && 'text-accent')}>
                <span className="block">{weekdayLabel(fromDayKey(d).getDay())[0]}</span>
                {fromDayKey(d).getDate()}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {habits.map((h) => (
            <tr key={h.id}>
              <th scope="row" className="sticky left-0 z-10 max-w-32 bg-bg pr-2 text-left font-normal">
                <button type="button" onClick={() => onOpen(h.id)} className="block max-w-32 truncate rounded-md text-sm font-medium hover:text-accent" title={`${h.name}: open month`}>
                  {h.name}
                </button>
              </th>
              {days.map((d) => (
                <td key={d}>
                  <Cell habit={h} day={d} today={today} onPick={(day) => onPick(h.id, day)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** One habit as a Mon–Sun calendar month. */
export function HabitCalendar({ habit, month, onPick }: { habit: Habit; month: DayKey; onPick: (day: DayKey) => void }) {
  const today = todayKey()
  const days = monthDays(month)
  const lead = WEEK_ORDER.indexOf(fromDayKey(days[0]).getDay() as (typeof WEEK_ORDER)[number])
  return (
    <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={`${habit.name}, ${format(fromDayKey(month), 'MMMM yyyy')}`}>
      {WEEK_ORDER.map((d) => (
        <span key={d} className="pb-1 text-center font-mono text-[10px] text-muted uppercase" aria-hidden="true">
          {weekdayLabel(d)}
        </span>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <span key={`pad-${i}`} />
      ))}
      {days.map((d) => (
        <Cell key={d} habit={habit} day={d} today={today} onPick={onPick} size="lg" />
      ))}
    </div>
  )
}

/** Correct one day's count. */
export function DaySheet({ habitId, day, onClose }: { habitId?: string; day?: DayKey; onClose: () => void }) {
  const habit = useData((s) => s.habits.find((h) => h.id === habitId))
  const count = useData((s) => (habitId && day ? countOn(s.habitDays, habitId, day) : 0))
  const dismissed = useData((s) => (habitId && day ? dismissedOn(s.habitDays, habitId, day) : false))
  const open = !!habit && !!day
  const info = habit && day ? needFor(ruleFor(habit, day), day) : undefined
  const status = habit && day ? habitStatus(habit, count, day, todayKey(), dismissed) : 'blank'
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={habit?.name ?? ''}
      description={day ? `${format(fromDayKey(day), 'EEEE d MMMM').toLowerCase()}${info?.off ? (info.need === 0 ? ' · rest day' : ` · exception day, minimum ${info.need}`) : ''}` : undefined}
    >
      {habit && day && info && (
        <div className="grid gap-5 px-6 pt-5 pb-6">
          <div className="flex items-center justify-center gap-5">
            <Button variant="soft" size="icon" aria-label="one less" disabled={count === 0} onClick={() => checkHabit(habit.id, day, -1)}>
              <span aria-hidden="true" className="text-2xl leading-none">−</span>
            </Button>
            <div className={cn('grid size-24 place-items-center rounded-card', statusFill[status])}>
              <output aria-live="polite" className="font-display text-3xl font-extrabold tabular-nums">
                {count}
                {info.need > 0 && <span className="text-base opacity-60">/{info.need}</span>}
              </output>
            </div>
            <Button variant="soft" size="icon" aria-label="one more" onClick={() => checkHabit(habit.id, day, 1)}>
              <span aria-hidden="true" className="text-2xl leading-none">+</span>
            </Button>
          </div>
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose}>
              done
            </Button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
