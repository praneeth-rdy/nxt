import { format } from 'date-fns'
import { fromDayKey, type DayKey } from '@/lib/dates'
import { diffDays, weekdayLabel, WEEK_ORDER } from '@/lib/dates'
import { needFor, ruleFor, type HabitStatus } from '@/lib/habits'
import type { HabitRule } from '@/store/schema'
import type { Habit } from '@/store/schema'

/** Cell fill per status: Lime done, amber partly, Tangerine missed. Text on all three is Ink. */
export const statusFill: Record<HabitStatus, string> = {
  green: 'bg-lime text-ink',
  amber: 'bg-partly text-ink',
  red: 'bg-tangerine text-ink',
  pending: 'bg-transparent ring-1 ring-inset ring-line-strong',
  blank: 'bg-surface-2/60',
  // Not this habit's day (weekly/monthly): fainter than a blank day, never a miss.
  none: 'bg-surface-2/25',
}

export const statusWord: Record<HabitStatus, string> = {
  green: 'done',
  amber: 'partly done',
  red: 'missed',
  pending: 'not yet',
  blank: '',
  none: 'not scheduled',
}

/** "Mon 21 Dec: 2 of 4, partly done" (or "rest day" on an exception day with no minimum). */
export function cellLabel(habit: Habit, day: DayKey, count: number, status: HabitStatus, dismissed = false): string {
  const date = format(fromDayKey(day), 'EEE d MMM')
  if (status === 'blank') return date
  if (status === 'none') return `${date}: not scheduled`
  const { need, off } = needFor(ruleFor(habit, day), day)
  if (off && need === 0) return `${date}: rest day, ${count} done`
  return `${date}: ${count} of ${need}${off ? ' (off day)' : ''}, ${statusWord[status]}${dismissed && status === 'red' ? ' (dismissed)' : ''}`
}

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`

/** "weekly · mon, thu", "monthly · on the 31st", or "daily". */
export function cadenceLabel(rule: HabitRule): string {
  if (rule.freq === 'weekly') {
    const days = WEEK_ORDER.filter((d) => (rule.weekDays ?? []).includes(d))
    return days.length === 7 ? 'weekly · every day' : `weekly · ${days.map(weekdayLabel).join(', ')}`
  }
  if (rule.freq === 'monthly') return `monthly · on the ${ordinal(rule.monthDay ?? 1)}`
  return 'daily'
}

/** "tomorrow", "thu", or "31 dec" for a day further out. */
export function nextDayLabel(day: DayKey, today: DayKey): string {
  const n = diffDays(day, today)
  if (n === 1) return 'tomorrow'
  if (n > 1 && n < 7) return format(fromDayKey(day), 'EEE').toLowerCase()
  return format(fromDayKey(day), 'd MMM').toLowerCase()
}
