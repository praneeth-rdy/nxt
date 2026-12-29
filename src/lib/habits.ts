// Pure habit logic: which rules apply on a day, and what colour a day gets. No store, no React; unit-tested.
import { getDaysInMonth } from 'date-fns'
import { addDayKey, fromDayKey, type DayKey } from './dates'
import type { Habit, HabitDay, HabitFreq, HabitRule, HabitSlot } from '@/store/schema'

/**
 * - `blank`   nothing to show: a future day, or before the habit started
 * - `pending` today with nothing done yet: not a miss until the day is over
 * - `red`     missed
 * - `amber`   partly done
 * - `green`   done (or a rest day)
 * - `none`    a weekly or monthly habit that isn't on this day
 */
export type HabitStatus = 'blank' | 'pending' | 'red' | 'amber' | 'green' | 'none'

/** The rules in effect on `day`: the last one starting on or before it (the first rule if `day` is earlier). */
export function ruleFor(habit: Pick<Habit, 'rules'>, day: DayKey): HabitRule {
  let rule = habit.rules[0]
  for (const r of habit.rules) if (r.from <= day) rule = r
  return rule
}

export const weekdayOf = (day: DayKey) => fromDayKey(day).getDay()

export const freqOf = (rule: Pick<HabitRule, 'freq'>): HabitFreq => rule.freq ?? 'daily'

/** The day a monthly habit falls on in `day`'s month: its date, or the month's last day when the month is shorter. */
export function monthlyDayIn(monthDay: number, day: DayKey): number {
  return Math.min(monthDay, getDaysInMonth(fromDayKey(day)))
}

/** Whether the habit is on for `day`: always for daily, on its weekdays for weekly, on its date for monthly. */
export function isScheduled(rule: HabitRule, day: DayKey): boolean {
  if (rule.freq === 'weekly') return (rule.weekDays ?? []).includes(weekdayOf(day))
  if (rule.freq === 'monthly') return fromDayKey(day).getDate() === monthlyDayIn(rule.monthDay ?? 1, day)
  return true
}

/** The next day from `from` (inclusive) the habit is on, looking up to ~2 months ahead. */
export function nextScheduled(habit: Pick<Habit, 'rules'>, from: DayKey): DayKey | undefined {
  for (let i = 0; i < 64; i++) {
    const d = addDayKey(from, i)
    if (isScheduled(ruleFor(habit, d), d)) return d
  }
  return undefined
}

export const isOffDay = (rule: HabitRule, day: DayKey) => !rule.freq && rule.offDays.includes(weekdayOf(day))

/** How many are needed on `day` to turn green, and whether it's an exception day. */
export function needFor(rule: HabitRule, day: DayKey): { need: number; off: boolean } {
  const off = isOffDay(rule, day)
  return { need: off ? rule.offMin : rule.target, off }
}

/**
 * Colour of one habit on one day.
 * Normal day (target T): 0 red, 1…T−1 amber, T+ green.
 * Exception day (minimum M): M = 0 always green; otherwise 0 red, 1…M−1 amber, M+ green.
 * Today at 0 is `pending`, never red, until the day ends.
 */
export function habitStatus(habit: Pick<Habit, 'rules' | 'startDay'>, count: number, day: DayKey, today: DayKey, dismissed = false): HabitStatus {
  if (day > today || day < habit.startDay) return 'blank'
  const rule = ruleFor(habit, day)
  if (!isScheduled(rule, day)) return 'none'
  const { need } = needFor(rule, day)
  if (count >= need) return 'green'
  // Dismissed: missed right away, even today and even with some done.
  if (dismissed) return 'red'
  if (count > 0) return 'amber'
  return day === today ? 'pending' : 'red'
}

export const countOn = (habitDays: Record<string, HabitDay>, habitId: string, day: DayKey) => habitDays[`${habitId}:${day}`]?.count ?? 0
export const dismissedOn = (habitDays: Record<string, HabitDay>, habitId: string, day: DayKey) => !!habitDays[`${habitId}:${day}`]?.dismissed

/** Habit checks per day across the given habits (each check counts as activity for the streak). */
export function habitChecksByDay(habits: Pick<Habit, 'id'>[], habitDays: Record<string, HabitDay>): Record<DayKey, number> {
  const live = new Set(habits.map((h) => h.id))
  const out: Record<DayKey, number> = {}
  for (const [k, d] of Object.entries(habitDays)) {
    const i = k.indexOf(':')
    if (i < 0 || !live.has(k.slice(0, i)) || !(d.count > 0)) continue
    const day = k.slice(i + 1)
    out[day] = (out[day] ?? 0) + d.count
  }
  return out
}

/** Adds day counts together. */
export function addCounts(...logs: Record<DayKey, number>[]): Record<DayKey, number> {
  const out: Record<DayKey, number> = {}
  for (const log of logs) for (const [k, n] of Object.entries(log)) if (n > 0) out[k] = (out[k] ?? 0) + n
  return out
}

/** Keeps a rule's numbers in range: target ≥ 1, 0 ≤ offMin ≤ target, weekdays 0–6 without repeats. */
export function cleanRule(r: Omit<HabitRule, 'from'>, from: DayKey): HabitRule {
  // Weekly and monthly are a single check on their day: no repeats, no exceptions.
  if (r.freq === 'weekly') {
    const weekDays = [...new Set((r.weekDays ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    return { from, target: 1, offDays: [], offMin: 0, freq: 'weekly', weekDays: weekDays.length ? weekDays : [fromDayKey(from).getDay()] }
  }
  if (r.freq === 'monthly') {
    const monthDay = Math.max(1, Math.min(31, Math.round(r.monthDay ?? 0) || fromDayKey(from).getDate()))
    return { from, target: 1, offDays: [], offMin: 0, freq: 'monthly', monthDay }
  }
  const target = Math.max(1, Math.min(99, Math.round(r.target) || 1))
  const offDays = [...new Set(r.offDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
  const offMin = Math.max(0, Math.min(target, Math.round(r.offMin) || 0))
  return { from, target, offDays, offMin }
}

/** New rules from `today`: replaces a rule that already starts today, otherwise starts a new one. Past days keep theirs. */
export function withRuleFrom(rules: HabitRule[], next: Omit<HabitRule, 'from'>, today: DayKey): HabitRule[] {
  const rule = cleanRule(next, today)
  const kept = rules.filter((r) => r.from < today)
  return [...kept, rule]
}

export const SLOTS: HabitSlot[] = ['morning', 'afternoon', 'evening']
export const isSlot = (x: unknown): x is HabitSlot => SLOTS.includes(x as HabitSlot)

/** morning 5:00–11:59, afternoon 12:00–16:59, evening 17:00–4:59 (late night still counts as the evening before). */
export function slotAt(now: Date = new Date()): HabitSlot {
  const h = now.getHours()
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  return 'evening'
}

/** `now`: anytime, or its slot is now or already passed today (still open, never red until the day ends). `later`: a slot still ahead. */
export function slotState(slot: HabitSlot | undefined, now: Date = new Date()): 'now' | 'later' {
  if (!slot) return 'now'
  const h = now.getHours()
  // Before 5 am it's still the previous evening; every slot of the new day is ahead.
  const current = h < 5 ? -1 : SLOTS.indexOf(slotAt(now))
  return SLOTS.indexOf(slot) <= current ? 'now' : 'later'
}

/** One time of day per repetition (`target` long), from `slots`, else the older single `slot`, else anytime (null). */
export function slotsOf(habit: Pick<Habit, 'slots' | 'slot'>, target: number): (HabitSlot | null)[] {
  const legacy = isSlot(habit.slot) ? habit.slot : null
  return Array.from({ length: target }, (_, i) => {
    if (Array.isArray(habit.slots)) return isSlot(habit.slots[i]) ? habit.slots[i] : null
    return legacy
  })
}

/** Time of day of the next unchecked repetition (undefined once all are done, or for anytime). */
export function nextSlot(habit: Pick<Habit, 'slots' | 'slot'>, count: number, target: number): HabitSlot | undefined {
  if (count >= target) return undefined
  return slotsOf(habit, target)[count] ?? undefined
}

/** "anytime", "evening", or per repetition "morning · afternoon ×2 · evening". */
export function slotsSummary(slots: (HabitSlot | null)[]): string {
  if (slots.every((x) => x === slots[0])) return slots[0] ?? 'anytime'
  const runs: [string, number][] = []
  for (const x of slots) {
    const name = x ?? 'anytime'
    const last = runs[runs.length - 1]
    if (last && last[0] === name) last[1]++
    else runs.push([name, 1])
  }
  return runs.map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)).join(' · ')
}

/** What to store: trailing anytimes dropped; nothing at all when every repetition is anytime. */
export function compactSlots(slots: (HabitSlot | null)[]): (HabitSlot | null)[] | undefined {
  const out = slots.map((x) => (isSlot(x) ? x : null))
  while (out.length && out[out.length - 1] === null) out.pop()
  return out.length ? out : undefined
}

export const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** A habit from a backup or a sync row, if it has a name and usable rules. */
export function validHabit(x: unknown): x is Habit {
  if (!isObj(x) || typeof x.id !== 'string' || typeof x.name !== 'string' || typeof x.startDay !== 'string' || !Array.isArray(x.rules) || x.rules.length === 0) return false
  return x.rules.every((r) => isObj(r) && typeof r.from === 'string' && typeof r.target === 'number' && Array.isArray(r.offDays) && typeof r.offMin === 'number')
}

