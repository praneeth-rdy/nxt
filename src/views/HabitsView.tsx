import { addMonths, format } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { EmptyState } from '@/components/EmptyState'
import { DaySheet, HabitCalendar, Legend, MonthMatrix } from '@/components/habits/HabitGrids'
import { HabitCheck } from '@/components/habits/HabitCheck'
import { HabitSheet } from '@/components/habits/HabitSheet'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { checkHabit, dismissHabit } from '@/lib/actions'
import { cn } from '@/lib/cn'
import { usingKeyboard } from '@/lib/inputModality'
import { copy } from '@/lib/copy'
import { dayKey, fromDayKey, todayKey, type DayKey } from '@/lib/dates'
import { countOn, dismissedOn, needFor, nextSlot, ruleFor, slotsOf, slotsSummary, slotState } from '@/lib/habits'
import { useData } from '@/store/data'
import type { Habit } from '@/store/schema'

const SPRING = [0.3, 1.3, 0.6, 1] as const
const menuItem = 'flex h-10 cursor-pointer items-center rounded-[10px] px-3 outline-none select-none data-highlighted:bg-surface-2'

export function HabitsView() {
  const habits = useData((s) => s.habits)
  const sorted = [...habits].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
  const today = todayKey()
  const [editing, setEditing] = useState<{ id?: string } | null>(null)
  const [picked, setPicked] = useState<{ habitId: string; day: DayKey } | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  const [month, setMonth] = useState(today.slice(0, 7) + '-01')

  const doneCount = useData((s) =>
    sorted.filter((h) => {
      const { need } = needFor(ruleFor(h, today), today)
      return countOn(s.habitDays, h.id, today) >= need
    }).length,
  )
  // Time of day only orders the list: anytime and current/earlier slots first, slots still ahead in "later today", done ones sink.
  const habitDays = useData((s) => s.habitDays)
  const groups = (() => {
    // Dismissed habits settle at the bottom with the done ones: nothing more to do today.
    const isDone = (h: Habit) => countOn(habitDays, h.id, today) >= needFor(ruleFor(h, today), today).need || dismissedOn(habitDays, h.id, today)
    const now: Habit[] = []
    const later: Habit[] = []
    // A habit goes by its next unchecked repetition: one set for morning + evening waits under "later today" once the morning one is checked.
    for (const h of sorted) {
      const target = ruleFor(h, today).target
      const next = nextSlot(h, countOn(habitDays, h.id, today), target)
      ;(!isDone(h) && slotState(next) === 'later' ? later : now).push(h)
    }
    now.sort((a, b) => Number(isDone(a)) - Number(isDone(b)))
    return { now, later }
  })()
  const focused = sorted.find((h) => h.id === focus)
  const thisMonth = month === today.slice(0, 7) + '-01'
  const shift = (n: number) => setMonth(dayKey(addMonths(fromDayKey(month), n)))

  return (
    <div className="mx-auto max-w-3xl px-5 pt-2 pb-10 md:pt-10">
      <PageHeader title="habits" kicker={copy.habitsKicker}>
        {sorted.length > 0 && (
          <div className="flex items-center gap-3">
            <p className="font-mono text-sm text-muted">
              <span className="text-fg">{doneCount}</span>/{sorted.length} today
            </p>
            <Button variant="primary" size="sm" onClick={() => setEditing({})}>
              <BrandIcon name="quick-add" className="size-4" /> habit
            </Button>
          </div>
        )}
      </PageHeader>

      {sorted.length === 0 ? (
        <EmptyState icon="done" title={copy.emptyHabits.title} body={copy.emptyHabits.body} tone="plain">
          <Button variant="primary" onClick={() => setEditing({})}>
            <BrandIcon name="quick-add" /> add a habit
          </Button>
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="today-habits">
            <h2 id="today-habits" className="pb-2 font-mono text-[11px] tracking-wider text-muted uppercase">
              today · {format(new Date(), 'EEE d MMM').toLowerCase()}
            </h2>
            <AnimatePresence>
              {doneCount === sorted.length && (
                <motion.p
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: SPRING }}
                  className="mb-3 rounded-row bg-lime px-4 py-3 text-sm font-semibold text-ink"
                  role="status"
                >
                  {copy.habitAllDone}
                </motion.p>
              )}
            </AnimatePresence>
            <ul className="grid gap-2">
              {groups.now.map((h) => (
                <TodayRow key={h.id} habit={h} today={today} onEdit={() => setEditing({ id: h.id })} onOpen={() => setFocus(h.id)} />
              ))}
            </ul>
            {groups.later.length > 0 && (
              <>
                <h3 className="pt-5 pb-2 font-mono text-[11px] tracking-wider text-muted uppercase">later today</h3>
                <ul className="grid gap-2 opacity-80">
                  {groups.later.map((h) => (
                    <TodayRow key={h.id} habit={h} today={today} onEdit={() => setEditing({ id: h.id })} onOpen={() => setFocus(h.id)} />
                  ))}
                </ul>
              </>
            )}
            <p className="pt-2 text-xs text-muted">Tap to add one. Long-press to take one back.</p>
          </section>

          <section className="pt-10" aria-labelledby="month-heading">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="previous month" onClick={() => shift(-1)}>
                  <BrandIcon name="next" className="size-4 rotate-180" />
                </Button>
                <h2 id="month-heading" className="min-w-32 text-center font-display text-lg font-extrabold tracking-brand lowercase">
                  {format(fromDayKey(month), 'MMMM yyyy')}
                </h2>
                <Button variant="ghost" size="icon" aria-label="next month" disabled={thisMonth} onClick={() => shift(1)}>
                  <BrandIcon name="next" className="size-4" />
                </Button>
              </div>
              {focused ? (
                <Button variant="soft" size="sm" onClick={() => setFocus(null)}>
                  all habits
                </Button>
              ) : (
                <Legend />
              )}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {focused ? (
                <motion.div key={`cal-${focused.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.24, ease: SPRING }}>
                  <div className="flex items-center justify-between gap-3 pb-3">
                    <h3 className="truncate font-display text-xl font-extrabold tracking-brand">{focused.name}</h3>
                    <Button variant="ghost" size="sm" onClick={() => setEditing({ id: focused.id })}>
                      edit
                    </Button>
                  </div>
                  <div className="max-w-md">
                    <HabitCalendar habit={focused} month={month} onPick={(day) => setPicked({ habitId: focused.id, day })} />
                  </div>
                  <div className="pt-4">
                    <Legend />
                  </div>
                </motion.div>
              ) : (
                <motion.div key="matrix" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
                  <MonthMatrix habits={sorted} month={month} onPick={(habitId, day) => setPicked({ habitId, day })} onOpen={setFocus} />
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </>
      )}

      <HabitSheet
        open={editing !== null}
        id={editing?.id}
        onClose={() => {
          setEditing(null)
          if (focus && !useData.getState().habits.some((h) => h.id === focus)) setFocus(null)
        }}
      />
      <DaySheet habitId={picked?.habitId} day={picked?.day} onClose={() => setPicked(null)} />
    </div>
  )
}

function TodayRow({ habit, today, onEdit, onOpen }: { habit: Habit; today: DayKey; onEdit: () => void; onOpen: () => void }) {
  const count = useData((s) => countOn(s.habitDays, habit.id, today))
  const dismissed = useData((s) => dismissedOn(s.habitDays, habit.id, today))
  const rule = ruleFor(habit, today)
  const { need, off } = needFor(rule, today)
  const done = need === 0 ? true : count >= need
  const slots = slotsOf(habit, rule.target)
  const upcoming = nextSlot(habit, count, rule.target)
  const meta = [
    rule.target > 1 && !off ? `${rule.target} times a day` : null,
    !slots.some(Boolean) ? null : rule.target > 1 && count > 0 && upcoming ? `next: ${upcoming}` : slotsSummary(slots),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <motion.li layout transition={{ duration: 0.28, ease: SPRING }} className={cn('flex items-center gap-3 rounded-row bg-surface py-2 pr-2 pl-3 ring-1 ring-line', done && 'ring-lime/60')}>
      <HabitCheck
        count={count}
        need={need === 0 ? 1 : need}
        label={
          dismissed && !done
            ? `${habit.name}: dismissed for today. Tap to bring it back`
            : `${habit.name}: ${count} of ${need === 0 ? rule.target : need} today${off ? (need === 0 ? ', rest day' : ', exception day') : ''}`
        }
        dismissed={dismissed}
        onAdd={() => checkHabit(habit.id, today, 1)}
        onRemove={() => checkHabit(habit.id, today, -1)}
        onUndismiss={() => useData.getState().dismissHabit(habit.id, today, false)}
      />
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={cn('block truncate text-[15px] font-medium', (done || dismissed) && 'text-muted')}>{habit.name}</span>
        <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {meta && <span className="text-[13px] text-muted">{meta}</span>}
          {off && <Chip tone="later">{need === 0 ? 'rest day' : `exception day · min ${need}`}</Chip>}
        </span>
      </button>
      <Menu.Root>
        <Menu.Trigger asChild>
          <Button variant="ghost" size="sm" aria-label={`more for ${habit.name}`}>
            <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
              <circle cx="3" cy="8" r="1.5" />
              <circle cx="8" cy="8" r="1.5" />
              <circle cx="13" cy="8" r="1.5" />
            </svg>
          </Button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content
            align="end"
            sideOffset={6}
            onCloseAutoFocus={(e) => {
              // Back to the ⋯ button only for keyboard users; after a click it would leave a stray ring.
              if (!usingKeyboard()) e.preventDefault()
            }}
            className="z-50 min-w-48 rounded-row bg-surface p-1.5 text-[15px] shadow-[0_24px_60px_-20px_rgb(21_19_26/0.4)] ring-1 ring-line"
          >
            <Menu.Item onSelect={onEdit} className={menuItem}>
              edit
            </Menu.Item>
            {dismissed ? (
              <Menu.Item onSelect={() => useData.getState().dismissHabit(habit.id, today, false)} className={menuItem}>
                bring back for today
              </Menu.Item>
            ) : (
              !done && (
                <Menu.Item onSelect={() => dismissHabit(habit.id, today)} className={menuItem}>
                  dismiss for today
                </Menu.Item>
              )
            )}
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </motion.li>
  )
}
