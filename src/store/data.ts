import { useMemo } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import { addDays, nextSaturday, set } from 'date-fns'
import { addDayKey, dayKey, todayKey, TONIGHT_HOUR, type DayKey } from '@/lib/dates'
import { addCounts, cleanRule, compactSlots, habitChecksByDay, isObj, isSlot, slotsOf, validHabit, withRuleFrom } from '@/lib/habits'
import { habitDayKey, migrate, SCHEMA_VERSION, TOMBSTONE_TTL_MS, type DataSnapshot, type Habit, type HabitDay, type HabitRule, type HabitSlot, type List, type ListColor, type PersistedData, type Task } from './schema'

export type LaterOption = 'tonight' | 'tomorrow' | 'weekend' | 'nextweek' | 'someday'

export type HabitRuleInput = Omit<HabitRule, 'from'>

/** A removed habit with its history, for undo. */
export interface RemovedHabit {
  habit: Habit
  days: Record<string, HabitDay>
}

export type NewTask = Partial<Omit<Task, 'id' | 'createdAt' | 'done' | 'order' | 'updatedAt'>> & { title: string }

interface DataState extends PersistedData {
  addTask: (t: NewTask) => string
  updateTask: (id: string, patch: Partial<Task>) => void
  completeTask: (id: string, now?: Date) => Task | undefined
  uncompleteTask: (id: string) => void
  laterTask: (id: string, option: LaterOption, now?: Date) => Task | undefined
  bringBack: (id: string) => void
  deleteTask: (id: string) => Task | undefined
  restoreTask: (t: Task) => void
  /** Rewrite `order` so the given ids appear in this sequence (others untouched). */
  reorder: (ids: string[]) => void
  moveToDay: (id: string, day: DayKey | undefined) => void
  addList: (name: string, emoji?: string, color?: ListColor) => string
  updateList: (id: string, patch: Partial<List>) => void
  deleteList: (id: string) => void
  addHabit: (name: string, rule: HabitRuleInput, slots?: (HabitSlot | null)[]) => string
  /** Renames; with `resetHistory` also clears every count and restarts the habit from today. */
  renameHabit: (id: string, name: string, opts?: { resetHistory?: boolean }) => void
  /** New target / exceptions from today on. Past days keep the rules they had. */
  updateHabitRule: (id: string, rule: HabitRuleInput) => void
  /** Time of day per repetition (null = anytime). Not versioned: it only orders the checklist. */
  setHabitSlots: (id: string, slots: (HabitSlot | null)[]) => void
  /** Adds `by` (+1 or −1) to a day's count, never below 0. */
  checkHabit: (id: string, day: DayKey, by: number) => void
  /** Give up on a habit for one day (it shows missed right away), or take that back. */
  dismissHabit: (id: string, day: DayKey, dismissed: boolean) => void
  deleteHabit: (id: string) => RemovedHabit | undefined
  restoreHabit: (removed: RemovedHabit) => void
  reorderHabits: (ids: string[]) => void
  importData: (snapshot: DataSnapshot) => void
  resetAll: () => void
  seedSamples: () => void
  /** Writes state that came from sync as-is, without stamping new edit times. */
  applySync: (patch: Partial<PersistedData>) => void
  /** Drops tombstones older than TOMBSTONE_TTL_MS. */
  pruneTombstones: (now?: number) => void
}

const empty: PersistedData = {
  version: SCHEMA_VERSION,
  tasks: [],
  lists: [],
  doneLog: {},
  tombstones: {},
  doneLogUpdatedAt: 0,
  otherDoneLogs: {},
  importedDone: {},
  otherImportedDone: {},
  habits: [],
  habitDays: {},
}

/** `floor` goes below 0 only when other synced devices counted that day, so an undo here can cancel a done from there. */
const bump = (log: Record<DayKey, number>, k: DayKey, by: number, floor = 0) => {
  const next = { ...log, [k]: Math.max(floor, (log[k] ?? 0) + by) }
  if (next[k] === 0) delete next[k]
  return next
}

/** Where a new task slots in: high priority goes to the top of its day, the rest to the end. */
function initialOrder(tasks: Task[], t: NewTask): number {
  const sameDay = tasks.filter((x) => !x.done && x.day === t.day)
  if (sameDay.length === 0) return Date.now()
  const orders = sameDay.map((x) => x.order)
  return t.priority === 2 ? Math.min(...orders) - 1 : Math.max(...orders) + 1
}

export const LIST_COLORS: ListColor[] = ['tangerine', 'lime', 'lilac', 'ink']

/** An edit time strictly after `prev`, so an edit in the same millisecond still counts as newer (sync keeps the newer copy). */
const after = (...prev: (number | undefined)[]) => Math.max(Date.now(), ...prev.map((p) => (p ?? 0) + 1))

/** Every edit stamps `updatedAt`, which sync uses to keep the newer copy. */
const stamp = <T extends { updatedAt: number }>(x: T, patch: Partial<T> = {}): T => ({ ...x, ...patch, updatedAt: after(x.updatedAt) })

const keyed = (kind: 'task' | 'list' | 'habit', items: { id: string; updatedAt: number }[]): [string, number][] => items.map((x) => [`${kind}:${x.id}`, x.updatedAt])

/** Records deletions so they reach other devices when sync is on. Each tombstone is newer than the copy it replaces. */
const bury = (tombstones: Record<string, number>, gone: [key: string, updatedAt: number][]) => {
  if (gone.length === 0) return tombstones
  const next = { ...tombstones }
  for (const [k, at] of gone) next[k] = after(at, tombstones[k])
  return next
}
const unbury = (tombstones: Record<string, number>, key: string) => {
  if (!(key in tombstones)) return tombstones
  const next = { ...tombstones }
  delete next[key]
  return next
}

/** The habit's day entries as tombstone keys (`habit_day:<habitId>:<day>`) with their edit times. */
const habitDayEntries = (habitDays: Record<string, HabitDay>, habitId: string): [string, number][] =>
  Object.entries(habitDays)
    .filter(([k]) => k.startsWith(`${habitId}:`))
    .map(([k, d]) => [`habit_day:${k}`, d.updatedAt])

const withoutHabitDays = (habitDays: Record<string, HabitDay>, habitId: string) =>
  Object.fromEntries(Object.entries(habitDays).filter(([k]) => !k.startsWith(`${habitId}:`)))

const othersOn = (others: Record<string, Record<DayKey, number>>, k: DayKey) => Object.values(others).reduce((n, log) => n + (log[k] ?? 0), 0)

export const useData = create<DataState>()(
  persist(
    (setState, get) => ({
      ...empty,

      addTask: (t) => {
        const id = nanoid(10)
        const now = Date.now()
        setState((s) => ({
          tasks: [
            ...s.tasks,
            { priority: 0, ...t, id, title: t.title.trim(), done: false, createdAt: now, updatedAt: now, order: initialOrder(s.tasks, t) },
          ],
        }))
        return id
      },

      updateTask: (id, patch) => setState((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? stamp(t, patch) : t)) })),

      completeTask: (id, now = new Date()) => {
        const prev = get().tasks.find((t) => t.id === id)
        if (!prev || prev.done) return prev
        setState((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? stamp(t, { done: true, doneAt: now.getTime(), snoozedUntil: undefined }) : t)),
          doneLog: bump(s.doneLog, dayKey(now), 1),
          doneLogUpdatedAt: Date.now(),
        }))
        return prev
      },

      uncompleteTask: (id) => {
        const prev = get().tasks.find((t) => t.id === id)
        if (!prev?.done) return
        setState((s) => {
          const k = prev.doneAt ? dayKey(new Date(prev.doneAt)) : undefined
          return {
            tasks: s.tasks.map((t) => (t.id === id ? stamp(t, { done: false, doneAt: undefined }) : t)),
            ...(k ? { doneLog: bump(s.doneLog, k, -1, -Math.max(othersOn(s.otherDoneLogs, k), s.importedDone[k] ?? 0)), doneLogUpdatedAt: Date.now() } : {}),
          }
        })
      },

      laterTask: (id, option, now = new Date()) => {
        const prev = get().tasks.find((t) => t.id === id)
        if (!prev) return
        const today = todayKey(now)
        let patch: Partial<Task>
        switch (option) {
          case 'tonight': {
            const tonight = set(now, { hours: TONIGHT_HOUR, minutes: 0, seconds: 0, milliseconds: 0 })
            const until = tonight.getTime() > now.getTime() ? tonight.getTime() : now.getTime() + 3 * 3600_000
            patch = { day: today, someday: false, snoozedUntil: until }
            break
          }
          case 'tomorrow':
            patch = { day: addDayKey(today, 1), someday: false, snoozedUntil: undefined }
            break
          case 'weekend':
            patch = { day: dayKey(now.getDay() === 6 ? addDays(now, 7) : nextSaturday(now)), someday: false, snoozedUntil: undefined }
            break
          case 'nextweek':
            patch = { day: addDayKey(today, 7), someday: false, snoozedUntil: undefined }
            break
          case 'someday':
            patch = { day: undefined, time: undefined, someday: true, snoozedUntil: undefined }
            break
        }
        setState((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? stamp(t, { ...patch, order: Date.now() }) : t)) }))
        return prev
      },

      bringBack: (id) =>
        setState((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? stamp(t, { day: todayKey(), someday: false, snoozedUntil: undefined, done: false, order: Math.min(0, ...s.tasks.map((x) => x.order)) - 1 }) : t,
          ),
        })),

      deleteTask: (id) => {
        const prev = get().tasks.find((t) => t.id === id)
        if (!prev) return prev
        setState((s) => ({ tasks: s.tasks.filter((t) => t.id !== id), tombstones: bury(s.tombstones, keyed('task', [prev])) }))
        return prev
      },

      // Undo puts back an earlier copy, which is itself a new edit.
      restoreTask: (task) =>
        setState((s) => {
          const t = { ...task, updatedAt: after(task.updatedAt, s.tasks.find((x) => x.id === task.id)?.updatedAt, s.tombstones[`task:${task.id}`]) }
          return {
            tasks: s.tasks.some((x) => x.id === task.id) ? s.tasks.map((x) => (x.id === task.id ? t : x)) : [...s.tasks, t],
            tombstones: unbury(s.tombstones, `task:${task.id}`),
          }
        }),

      reorder: (ids) => {
        const current = get().tasks.filter((t) => ids.includes(t.id))
        const slots = current.map((t) => t.order).sort((a, b) => a - b)
        const orderOf = new Map(ids.map((id, i) => [id, slots[i] ?? i]))
        setState((s) => ({
          tasks: s.tasks.map((t) => (orderOf.has(t.id) && t.order !== orderOf.get(t.id) ? stamp(t, { order: orderOf.get(t.id)! }) : t)),
        }))
      },

      moveToDay: (id, day) =>
        setState((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? stamp(t, { day, someday: day ? false : t.someday, snoozedUntil: undefined, order: Date.now() }) : t)),
        })),

      addList: (name, emoji = '✦', color) => {
        const id = nanoid(8)
        setState((s) => ({
          lists: [
            ...s.lists,
            { id, name: name.trim(), emoji, color: color ?? LIST_COLORS[s.lists.length % LIST_COLORS.length], order: s.lists.length, updatedAt: Date.now() },
          ],
        }))
        return id
      },

      updateList: (id, patch) => setState((s) => ({ lists: s.lists.map((l) => (l.id === id ? stamp(l, patch) : l)) })),

      deleteList: (id) =>
        setState((s) => ({
          tombstones: bury(s.tombstones, keyed('list', s.lists.filter((l) => l.id === id))),
          lists: s.lists.filter((l) => l.id !== id),
          tasks: s.tasks.map((t) => (t.listId === id ? stamp(t, { listId: undefined }) : t)),
        })),

      addHabit: (name, rule, slots) => {
        const kept = slots && compactSlots(slots)
        const id = nanoid(10)
        const now = Date.now()
        const today = todayKey()
        setState((s) => ({
          habits: [
            ...s.habits,
            { id, name: name.trim(), ...(kept ? { slots: kept } : {}), order: Math.max(-1, ...s.habits.map((h) => h.order)) + 1, startDay: today, rules: [cleanRule(rule, today)], createdAt: now, updatedAt: now },
          ],
        }))
        return id
      },

      renameHabit: (id, name, opts) =>
        setState((s) => {
          const habit = s.habits.find((h) => h.id === id)
          if (!habit) return {}
          if (!opts?.resetHistory) return { habits: s.habits.map((h) => (h.id === id ? stamp(h, { name: name.trim() }) : h)) }
          const today = todayKey()
          const current = habit.rules[habit.rules.length - 1]
          return {
            habits: s.habits.map((h) => (h.id === id ? stamp(h, { name: name.trim(), startDay: today, rules: [{ ...current, from: today }] }) : h)),
            habitDays: withoutHabitDays(s.habitDays, id),
            tombstones: bury(s.tombstones, habitDayEntries(s.habitDays, id)),
          }
        }),

      updateHabitRule: (id, rule) =>
        setState((s) => ({ habits: s.habits.map((h) => (h.id === id ? stamp(h, { rules: withRuleFrom(h.rules, rule, todayKey()) }) : h)) })),

      setHabitSlots: (id, slots) =>
        setState((s) => ({
          habits: s.habits.map((h) => {
            if (h.id !== id) return h
            const next = compactSlots(slots)
            const { slot: _legacy, slots: prev, ...rest } = h
            if (!_legacy && JSON.stringify(prev ?? null) === JSON.stringify(next ?? null)) return h
            return stamp(next ? { ...rest, slots: next } : rest, {})
          }),
        })),

      checkHabit: (id, day, by) =>
        setState((s) => {
          if (!s.habits.some((h) => h.id === id)) return {}
          const k = habitDayKey(id, day)
          const prev = s.habitDays[k]
          const count = Math.max(0, (prev?.count ?? 0) + by)
          if (count === (prev?.count ?? 0)) return {}
          // Checking one more takes a dismissal back: it's being done after all.
          const dismissed = by < 0 && prev?.dismissed ? { dismissed: true } : {}
          return {
            habitDays: { ...s.habitDays, [k]: { count, ...dismissed, updatedAt: after(prev?.updatedAt, s.tombstones[`habit_day:${k}`]) } },
            tombstones: unbury(s.tombstones, `habit_day:${k}`),
          }
        }),

      dismissHabit: (id, day, dismissed) =>
        setState((s) => {
          if (!s.habits.some((h) => h.id === id)) return {}
          const k = habitDayKey(id, day)
          const prev = s.habitDays[k]
          if (!!prev?.dismissed === dismissed) return {}
          const { dismissed: _d, ...rest } = prev ?? { count: 0, updatedAt: 0 }
          return {
            habitDays: { ...s.habitDays, [k]: { ...rest, ...(dismissed ? { dismissed: true } : {}), updatedAt: after(prev?.updatedAt, s.tombstones[`habit_day:${k}`]) } },
            tombstones: unbury(s.tombstones, `habit_day:${k}`),
          }
        }),

      deleteHabit: (id) => {
        const s = get()
        const habit = s.habits.find((h) => h.id === id)
        if (!habit) return undefined
        const days = Object.fromEntries(Object.entries(s.habitDays).filter(([k]) => k.startsWith(`${id}:`)))
        setState((st) => ({
          habits: st.habits.filter((h) => h.id !== id),
          habitDays: withoutHabitDays(st.habitDays, id),
          tombstones: bury(st.tombstones, [...keyed('habit', [habit]), ...habitDayEntries(st.habitDays, id)]),
        }))
        return { habit, days }
      },

      // Undo puts the habit and its history back as new edits, newer than their tombstones.
      restoreHabit: ({ habit, days }) =>
        setState((s) => {
          let tombstones = s.tombstones
          const habitDays = { ...s.habitDays }
          for (const [k, d] of Object.entries(days)) {
            habitDays[k] = { ...d, updatedAt: after(d.updatedAt, s.habitDays[k]?.updatedAt, s.tombstones[`habit_day:${k}`]) }
            tombstones = unbury(tombstones, `habit_day:${k}`)
          }
          const h = { ...habit, updatedAt: after(habit.updatedAt, s.tombstones[`habit:${habit.id}`]) }
          return {
            habits: s.habits.some((x) => x.id === habit.id) ? s.habits.map((x) => (x.id === habit.id ? h : x)) : [...s.habits, h],
            habitDays,
            tombstones: unbury(tombstones, `habit:${habit.id}`),
          }
        }),

      reorderHabits: (ids) =>
        setState((s) => {
          const orderOf = new Map(ids.map((id, i) => [id, i]))
          return { habits: s.habits.map((h) => (orderOf.has(h.id) && h.order !== orderOf.get(h.id) ? stamp(h, { order: orderOf.get(h.id)! }) : h)) }
        }),

      // Replacing everything is an edit to every item: what's gone becomes a tombstone, what's imported is stamped now.
      // A backup's done log is the full total across devices (see exportSnapshot). It goes in `importedDone`, not in this
      // browser's own log, because the account may already hold the same days in other devices' rows (see allDone).
      importData: (snap) =>
        setState((s) => {
          const now = Date.now()
          const snapHabits = snap.habits ?? []
          const snapDays = snap.habitDays ?? {}
          const keep = new Set([
            ...snap.tasks.map((t) => `task:${t.id}`),
            ...snap.lists.map((l) => `list:${l.id}`),
            ...snapHabits.map((h) => `habit:${h.id}`),
            ...Object.keys(snapDays).map((k) => `habit_day:${k}`),
          ])
          const local = new Map([
            ...keyed('task', s.tasks),
            ...keyed('list', s.lists),
            ...keyed('habit', s.habits),
            ...Object.entries(s.habitDays).map(([k, d]): [string, number] => [`habit_day:${k}`, d.updatedAt]),
          ])
          const tombstones = bury(s.tombstones, [...local].filter(([k]) => !keep.has(k)))
          const fresh = (k: string) => {
            const at = after(local.get(k), s.tombstones[k])
            delete tombstones[k]
            return at
          }
          return {
            tasks: snap.tasks.map((t) => ({ ...t, updatedAt: fresh(`task:${t.id}`) })),
            lists: snap.lists.map((l) => ({ ...l, updatedAt: fresh(`list:${l.id}`) })),
            habits: snapHabits.map((h) => ({ ...h, updatedAt: fresh(`habit:${h.id}`) })),
            habitDays: Object.fromEntries(Object.entries(snapDays).map(([k, d]) => [k, { count: d.count, ...(d.dismissed ? { dismissed: true } : {}), updatedAt: fresh(`habit_day:${k}`) }])),
            doneLog: {},
            importedDone: { ...(snap.doneLog ?? {}) },
            doneLogUpdatedAt: now,
            tombstones,
            version: SCHEMA_VERSION,
          }
        }),

      resetAll: () =>
        setState((s) => ({
          ...empty,
          tombstones: bury(s.tombstones, [
            ...keyed('task', s.tasks),
            ...keyed('list', s.lists),
            ...keyed('habit', s.habits),
            ...s.habits.flatMap((h) => habitDayEntries(s.habitDays, h.id)),
          ]),
          doneLogUpdatedAt: Date.now(),
        })),

      seedSamples: () => {
        const today = todayKey()
        const { addList, addTask } = get()
        const me = addList('me time', '🫧', 'lilac')
        const school = addList('school', '📚', 'lime')
        const gym = addList('gym', '💪', 'tangerine')
        addTask({ title: 'reply to the group chat', day: today })
        addTask({ title: 'finish the essay outline', day: today, listId: school, priority: 2 })
        addTask({ title: 'leg day', day: today, time: '18:00', listId: gym })
        addTask({ title: 'drink some water', day: today, listId: me })
        addTask({ title: 'read 10 pages', day: addDayKey(today, 1), listId: me })
        addTask({ title: 'book the dentist', day: addDayKey(today, 2) })
        addTask({ title: 'learn to make ramen from scratch', someday: true, listId: me })
      },

      applySync: (patch) => setState(patch),

      pruneTombstones: (now = Date.now()) => {
        const old = Object.entries(get().tombstones).filter(([, at]) => now - at > TOMBSTONE_TTL_MS)
        if (old.length === 0) return
        setState((s) => {
          const tombstones = { ...s.tombstones }
          for (const [k] of old) delete tombstones[k]
          return { tombstones }
        })
      },
    }),
    {
      name: 'nxt:data',
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, from) => migrate(persisted, from) as DataState,
      partialize: (s): PersistedData => ({
        version: s.version,
        tasks: s.tasks,
        lists: s.lists,
        doneLog: s.doneLog,
        tombstones: s.tombstones,
        doneLogUpdatedAt: s.doneLogUpdatedAt,
        otherDoneLogs: s.otherDoneLogs,
        importedDone: s.importedDone,
        otherImportedDone: s.otherImportedDone,
        habits: s.habits,
        habitDays: s.habitDays,
      }),
      onRehydrateStorage: () => (state) => state?.pruneTombstones(),
    },
  ),
)

export function exportSnapshot(): DataSnapshot {
  const { tasks, lists, habits, habitDays } = useData.getState()
  // doneLog stays tasks-only: habit checks travel as habitDays, so they're never counted twice after an import.
  return { version: SCHEMA_VERSION, tasks, lists, doneLog: allDone(useData.getState()), habits, habitDays }
}

type DoneState = Pick<PersistedData, 'doneLog' | 'otherDoneLogs' | 'importedDone' | 'otherImportedDone'>

/**
 * Done counts per day across this browser and other synced devices (drives the streak).
 * Each device's own counts add up. Imported counts (from a backup) may repeat days the account already holds in
 * another device's row, and can't be told apart, so per day the total is the larger of
 * - the sum of every device's own counts, and
 * - for each device with imported counts, its own counts plus its imported ones.
 * That never counts a backed-up day twice and never drops a day only the backup has.
 */
export function allDone(s: DoneState): Record<DayKey, number> {
  const owns = [s.doneLog, ...Object.values(s.otherDoneLogs ?? {})]
  const imports: [Record<DayKey, number>, Record<DayKey, number>][] = [[s.doneLog, s.importedDone ?? {}]]
  for (const [id, imported] of Object.entries(s.otherImportedDone ?? {})) imports.push([s.otherDoneLogs?.[id] ?? {}, imported])
  const days = new Set([...owns.flatMap((l) => Object.keys(l)), ...imports.flatMap(([, i]) => Object.keys(i))])
  const total: Record<DayKey, number> = {}
  for (const k of days) {
    let n = owns.reduce((sum, l) => sum + (l[k] ?? 0), 0)
    for (const [own, imported] of imports) if (imported[k]) n = Math.max(n, (own[k] ?? 0) + imported[k])
    if (n > 0) total[k] = n
  }
  return total
}

/** Hook form of `allDone`, stable between renders. */
export function useAllDone(): Record<DayKey, number> {
  const doneLog = useData((s) => s.doneLog)
  const otherDoneLogs = useData((s) => s.otherDoneLogs)
  const importedDone = useData((s) => s.importedDone)
  const otherImportedDone = useData((s) => s.otherImportedDone)
  return useMemo(() => allDone({ doneLog, otherDoneLogs, importedDone, otherImportedDone }), [doneLog, otherDoneLogs, importedDone, otherImportedDone])
}

/**
 * Activity per day for the streak: tasks finished on every device plus habit checks.
 * Every habit check counts, like finishing a task.
 */
export function useActivity(): Record<DayKey, number> {
  const done = useAllDone()
  const habits = useData((s) => s.habits)
  const habitDays = useData((s) => s.habitDays)
  return useMemo(() => addCounts(done, habitChecksByDay(habits, habitDays)), [done, habits, habitDays])
}

/** Light validation for imported JSON, so a bad file can't break the app. */
export function parseSnapshot(raw: unknown): DataSnapshot {
  const o = raw as Partial<DataSnapshot>
  if (!o || typeof o !== 'object' || !Array.isArray(o.tasks) || !Array.isArray(o.lists)) {
    throw new Error('This file is not an nxt export.')
  }
  const tasks = o.tasks.filter((t): t is Task => !!t && typeof t.id === 'string' && typeof t.title === 'string')
  const lists = o.lists.filter((l): l is List => !!l && typeof l.id === 'string' && typeof l.name === 'string')
  const habits = (Array.isArray(o.habits) ? o.habits.filter(validHabit) : []).map(({ slot, slots, ...h }, i) => {
    // Older backups had one `slot`; keep it as a time of day for every repetition.
    const kept = Array.isArray(slots) ? compactSlots(slots) : isSlot(slot) ? compactSlots(slotsOf({ slot }, h.rules[h.rules.length - 1]?.target ?? 1)) : undefined
    return {
      ...h,
      ...(kept ? { slots: kept } : {}),
      order: typeof h.order === 'number' ? h.order : i,
      createdAt: typeof h.createdAt === 'number' ? h.createdAt : 0,
      rules: h.rules.map((r) => cleanRule(r, r.from)).sort((a, b) => a.from.localeCompare(b.from)),
    }
  })
  const ids = new Set(habits.map((h) => h.id))
  const habitDays: Record<string, HabitDay> = {}
  if (isObj(o.habitDays))
    for (const [k, d] of Object.entries(o.habitDays)) {
      const i = k.indexOf(':')
      if (i > 0 && ids.has(k.slice(0, i)) && isObj(d) && typeof d.count === 'number' && d.count >= 0) habitDays[k] = { count: Math.floor(d.count), ...(d.dismissed === true ? { dismissed: true } : {}), updatedAt: 0 }
    }
  return { version: SCHEMA_VERSION, tasks, lists, doneLog: o.doneLog && typeof o.doneLog === 'object' ? o.doneLog : {}, habits, habitDays }
}
