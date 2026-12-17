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

export interface DataSnapshot {
  version: number
  tasks: Task[]
  lists: List[]
  /** Number of tasks finished per day, kept even when tasks are deleted (drives the streak). */
  doneLog: Record<DayKey, number>
}

/** Sync bookkeeping kept next to the data (see CLAUDE.md, "Sync"). Signed-out use never reads it. */
export interface SyncFields {
  /** Deleted tasks and lists, `task:<id>` / `list:<id>` → deletion time (epoch ms), so deletes can sync. */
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

export type PersistedData = DataSnapshot & SyncFields

export const SCHEMA_VERSION = 3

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
  data.version = SCHEMA_VERSION
  return data
}
