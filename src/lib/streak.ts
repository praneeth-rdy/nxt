import { addDayKey, todayKey, type DayKey } from './dates'

export interface StreakInfo {
  current: number
  best: number
  /** True if something was finished today. */
  doneToday: boolean
}

/**
 * A streak counts consecutive days with at least one task done.
 * It's still alive if today has nothing yet but yesterday did: no guilt before the day is over.
 */
export function computeStreak(doneLog: Record<DayKey, number>, now: Date = new Date()): StreakInfo {
  const has = (k: DayKey) => (doneLog[k] ?? 0) > 0
  const today = todayKey(now)
  const doneToday = has(today)

  let current = 0
  let cursor = doneToday ? today : addDayKey(today, -1)
  while (has(cursor)) {
    current++
    cursor = addDayKey(cursor, -1)
  }

  const days = Object.keys(doneLog).filter(has).sort()
  let best = 0
  let run = 0
  let prev: DayKey | undefined
  for (const d of days) {
    run = prev && addDayKey(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return { current, best: Math.max(best, current), doneToday }
}
