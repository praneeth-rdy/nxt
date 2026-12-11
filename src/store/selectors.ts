import { addDayKey, diffDays, todayKey, type DayKey } from '@/lib/dates'
import type { Task } from './schema'

const byOrder = (a: Task, b: Task) => a.order - b.order

/** Open tasks planned for today or earlier (includes ones snoozed until tonight). */
export function todayTasks(tasks: Task[], now: Date = new Date()): Task[] {
  const today = todayKey(now)
  return tasks.filter((t) => !t.done && !t.someday && t.day !== undefined && t.day <= today).sort(byOrder)
}

export const isSnoozed = (t: Task, now: Date = new Date()) => !!t.snoozedUntil && t.snoozedUntil > now.getTime()

/** The queue behind the Next card: today's open tasks that aren't snoozed, in the order you set. */
export function nextQueue(tasks: Task[], now: Date = new Date()): Task[] {
  return todayTasks(tasks, now).filter((t) => !isSnoozed(t, now))
}

export function doneOn(tasks: Task[], day: DayKey): Task[] {
  return tasks
    .filter((t) => t.done && t.doneAt && todayKey(new Date(t.doneAt)) === day)
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
}

export type LaterGroupKey = 'tonight' | 'tomorrow' | 'this week' | 'further out' | 'someday'

export function laterGroups(tasks: Task[], now: Date = new Date()): { key: LaterGroupKey; tasks: Task[] }[] {
  const today = todayKey(now)
  const groups: Record<LaterGroupKey, Task[]> = { tonight: [], tomorrow: [], 'this week': [], 'further out': [], someday: [] }
  for (const t of tasks) {
    if (t.done) continue
    if (t.someday || !t.day) groups.someday.push(t)
    else if (t.day <= today) {
      if (isSnoozed(t, now)) groups.tonight.push(t)
    } else if (t.day === addDayKey(today, 1)) groups.tomorrow.push(t)
    else if (diffDays(t.day, today) < 7) groups['this week'].push(t)
    else groups['further out'].push(t)
  }
  const sortDay = (a: Task, b: Task) => (a.day ?? '').localeCompare(b.day ?? '') || a.order - b.order
  return (Object.keys(groups) as LaterGroupKey[]).map((key) => ({ key, tasks: groups[key].sort(sortDay) })).filter((g) => g.tasks.length)
}

export function laterCount(tasks: Task[], now: Date = new Date()): number {
  return laterGroups(tasks, now).reduce((n, g) => n + g.tasks.length, 0)
}

export function tasksForDay(tasks: Task[], day: DayKey): Task[] {
  return tasks.filter((t) => t.day === day && !t.someday).sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order)
}

export function unscheduled(tasks: Task[]): Task[] {
  return tasks.filter((t) => !t.done && (t.someday || !t.day)).sort(byOrder)
}

export function listTasks(tasks: Task[], listId: string): { open: Task[]; done: Task[] } {
  const mine = tasks.filter((t) => t.listId === listId)
  return {
    open: mine.filter((t) => !t.done).sort((a, b) => (a.day ?? '9999').localeCompare(b.day ?? '9999') || a.order - b.order),
    done: mine.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0)),
  }
}
