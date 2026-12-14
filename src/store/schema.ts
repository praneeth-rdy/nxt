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
}

export type PersistedData = DataSnapshot & SyncFields

export const SCHEMA_VERSION = 2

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
  data.version = SCHEMA_VERSION
  return data
}
