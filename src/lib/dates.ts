import { addDays, differenceInCalendarDays, format, isValid, parse, startOfWeek } from 'date-fns'

/** A calendar day in the user's local time zone, as yyyy-MM-dd. */
export type DayKey = string

export const dayKey = (d: Date): DayKey => format(d, 'yyyy-MM-dd')
export const todayKey = (now: Date = new Date()): DayKey => dayKey(now)
export const fromDayKey = (k: DayKey): Date => parse(k, 'yyyy-MM-dd', new Date())
export const isDayKey = (k: unknown): k is DayKey => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && isValid(fromDayKey(k))
export const addDayKey = (k: DayKey, n: number): DayKey => dayKey(addDays(fromDayKey(k), n))
export const diffDays = (a: DayKey, b: DayKey): number => differenceInCalendarDays(fromDayKey(a), fromDayKey(b))

/** Monday-first week that contains `k`. */
export const weekDays = (k: DayKey): DayKey[] => {
  const start = startOfWeek(fromDayKey(k), { weekStartsOn: 1 })
  return Array.from({ length: 7 }, (_, i) => dayKey(addDays(start, i)))
}

/** Short, lowercase, friendly label for a day relative to today. */
export const relativeDayLabel = (k: DayKey, now: Date = new Date()): string => {
  const d = diffDays(k, todayKey(now))
  if (d === 0) return 'today'
  if (d === 1) return 'tomorrow'
  if (d === -1) return 'yesterday'
  if (d > 1 && d < 7) return format(fromDayKey(k), 'EEEE').toLowerCase()
  if (d < 0) return 'from earlier'
  return format(fromDayKey(k), 'EEE d MMM').toLowerCase()
}

/** 'HH:mm' → '7am' / '7:30pm' */
export const formatTime = (t: string): string => {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return m ? `${h12}:${String(m).padStart(2, '0')}${suffix}` : `${h12}${suffix}`
}

/** Hour at which "tonight" starts. */
export const TONIGHT_HOUR = 18

/** Weekdays Monday first, as `Date.getDay()` numbers (0 = Sunday). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const

/** 0–6 (Sunday first, like `Date.getDay()`) → 'sun' … 'sat'. */
export const weekdayLabel = (d: number): string => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d] ?? ''
