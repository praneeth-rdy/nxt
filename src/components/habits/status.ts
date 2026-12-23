import { format } from 'date-fns'
import { fromDayKey, type DayKey } from '@/lib/dates'
import { needFor, ruleFor, type HabitStatus } from '@/lib/habits'
import type { Habit } from '@/store/schema'

/** Cell fill per status: Lime done, amber partly, Tangerine missed. Text on all three is Ink. */
export const statusFill: Record<HabitStatus, string> = {
  green: 'bg-lime text-ink',
  amber: 'bg-partly text-ink',
  red: 'bg-tangerine text-ink',
  pending: 'bg-transparent ring-1 ring-inset ring-line-strong',
  blank: 'bg-surface-2/60',
}

export const statusWord: Record<HabitStatus, string> = {
  green: 'done',
  amber: 'partly done',
  red: 'missed',
  pending: 'not yet',
  blank: '',
}

/** "Mon 21 Dec: 2 of 4, partly done" (or "rest day" on an exception day with no minimum). */
export function cellLabel(habit: Habit, day: DayKey, count: number, status: HabitStatus, dismissed = false): string {
  const date = format(fromDayKey(day), 'EEE d MMM')
  if (status === 'blank') return date
  const { need, off } = needFor(ruleFor(habit, day), day)
  if (off && need === 0) return `${date}: rest day, ${count} done`
  return `${date}: ${count} of ${need}${off ? ' (off day)' : ''}, ${statusWord[status]}${dismissed && status === 'red' ? ' (dismissed)' : ''}`
}
