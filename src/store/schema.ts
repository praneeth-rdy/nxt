import type { DayKey } from '@/lib/dates'

export type Priority = 0 | 1 | 2
export type ListColor = 'tangerine' | 'lime' | 'lilac' | 'ink'

export interface Task {
  id: string
  title: string
  notes?: string
  listId?: string
  priority: Priority
  /** Day the task is planned for. Undefined = not scheduled. */
  day?: DayKey
  /** Optional time on that day, 'HH:mm'. */
  time?: string
  /** Parked with no date ("someday"). */
  someday?: boolean
  /** Hidden from the Next card until this moment (epoch ms), e.g. "tonight". */
  snoozedUntil?: number
  done: boolean
  doneAt?: number
  /** Manual sort order; lower comes first. */
  order: number
  createdAt: number
  /** Last local edit (epoch ms). Sync keeps the newer copy of each task by this. */
  updatedAt: number
}

export interface List {
  id: string
  name: string
  emoji: string
  color: ListColor
  order: number
  /** Last local edit (epoch ms). */
  updatedAt: number
}

/** Rules for a habit from `from` onward. Edits add a new rule from today, so past days keep the rules they had. */
export interface HabitRule {
  /** First day these rules apply to. */
  from: DayKey
  /** Times to do it on a normal day (at least 1). */
  target: number
  /** Exception weekdays, 0 = Sunday … 6 = Saturday. */
  offDays: number[]
  /** Minimum count on an exception day (0 = a rest day, always fine). Never above `target`. */
  offMin: number
  /** How often: unset = daily. Weekly and monthly are once on each scheduled day (target 1, no exceptions). */
  freq?: 'weekly' | 'monthly'
  /** Weekly: the weekdays it's on, 0 = Sunday … 6 = Saturday (at least one). */
  weekDays?: number[]
  /** Monthly: day of the month, 1–31. Months without it use their last day. */
  monthDay?: number
}

export type HabitFreq = 'daily' | 'weekly' | 'monthly'

/** Part of the day a habit belongs to. Only orders the checklist; never changes a day's colour. */
export type HabitSlot = 'morning' | 'afternoon' | 'evening'

export interface Habit {
  id: string
  name: string
  /** Time of day per repetition (index 0 = first check of the day); null or missing = anytime. Only orders the checklist. */
  slots?: (HabitSlot | null)[]
  /** Before 0.3.1: one time of day for every repetition. Read as `slots` filled with it; never written now. */
  slot?: HabitSlot
  order: number
  /** First tracked day. Resetting history moves it to that day; earlier days show blank. */
  startDay: DayKey
  /** Sorted by `from`; the first one starts on `startDay`. */
  rules: HabitRule[]
  createdAt: number
  /** Last local edit (epoch ms). */
  updatedAt: number
}

/** How many times a habit was done on one day. Keyed `<habitId>:<YYYY-MM-DD>` so sync merges per day. */
export interface HabitDay {
  count: number
  /** Given up on for the day (e.g. "no junk food" already broken): shows missed right away until it's done. */
  dismissed?: boolean
  /** Last local edit (epoch ms). */
  updatedAt: number
}

export const habitDayKey = (habitId: string, day: DayKey) => `${habitId}:${day}`

export interface DataSnapshot {
  version: number
  tasks: Task[]
  lists: List[]
  /** Number of tasks finished per day, kept even when tasks are deleted (drives the streak). */
  doneLog: Record<DayKey, number>
  /** Optional so older backups (before habits) still import. */
  habits?: Habit[]
  habitDays?: Record<string, HabitDay>
}

/** Sync bookkeeping kept next to the data (see CLAUDE.md, "Sync"). Signed-out use never reads it. */
export interface SyncFields {
  /** Deleted items, `task:<id>` / `list:<id>` / `habit:<id>` / `habit_day:<habitId>:<day>` → deletion time (epoch ms), so deletes can sync. */
  tombstones: Record<string, number>
  /** When this browser's own `doneLog` last changed (epoch ms). */
  doneLogUpdatedAt: number
  /** Done counts finished on other synced devices, by device id. The streak adds them to `doneLog`. */
  otherDoneLogs: Record<string, Record<DayKey, number>>
  /**
   * Done counts that came from an imported backup. They can't be told apart by device, so they are never added on
   * top of synced counts: per day the streak takes the larger of the two (see `allDone`).
   */
  importedDone: Record<DayKey, number>
  /** `importedDone` of other synced devices, by device id. */
  otherImportedDone: Record<string, Record<DayKey, number>>
}

export type PersistedData = Omit<DataSnapshot, 'habits' | 'habitDays'> & SyncFields & { habits: Habit[]; habitDays: Record<string, HabitDay> }

export const SCHEMA_VERSION = 4

/** Tombstones older than this are dropped on load; by then every synced device has seen them. */
export const TOMBSTONE_TTL_MS = 90 * 24 * 3600_000

/** Upgrade persisted data from older versions. */
export function migrate(persisted: unknown, fromVersion: number, now: number = Date.now()): Partial<PersistedData> {
  const data = { ...((persisted ?? {}) as Partial<PersistedData>) }
  // Each step upgrades one version; add a new `if` per version bump.
  if (fromVersion < 2) {
    // v2: per-item `updatedAt` and sync bookkeeping. Existing tasks keep every field.
    data.tasks = (data.tasks ?? []).map((t) => ({ ...t, updatedAt: t.updatedAt ?? t.doneAt ?? t.createdAt ?? now }))
    data.lists = (data.lists ?? []).map((l) => ({ ...l, updatedAt: l.updatedAt ?? now }))
    data.tombstones = data.tombstones ?? {}
    data.doneLogUpdatedAt = data.doneLogUpdatedAt ?? (Object.keys(data.doneLog ?? {}).length ? now : 0)
    data.otherDoneLogs = data.otherDoneLogs ?? {}
  }
  if (fromVersion < 3) {
    // v3: imported done counts kept apart from this browser's own, so they never double-count with synced devices.
    data.importedDone = data.importedDone ?? {}
    data.otherImportedDone = data.otherImportedDone ?? {}
  }
  if (fromVersion < 4) {
    // v4: habits and their per-day counts.
    data.habits = data.habits ?? []
    data.habitDays = data.habitDays ?? {}
  }
  data.version = SCHEMA_VERSION
  return data
}
