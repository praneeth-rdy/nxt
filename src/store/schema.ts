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
}

export interface List {
  id: string
  name: string
  emoji: string
  color: ListColor
  order: number
}

export interface DataSnapshot {
  version: number
  tasks: Task[]
  lists: List[]
  /** Number of tasks finished per day, kept even when tasks are deleted (drives the streak). */
  doneLog: Record<DayKey, number>
}

export const SCHEMA_VERSION = 1

/** Upgrade persisted data from older versions. Add a case per version bump. */
export function migrate(persisted: unknown, fromVersion: number): Partial<DataSnapshot> {
  const data = (persisted ?? {}) as Partial<DataSnapshot>
  switch (fromVersion) {
    // case 0: future migrations go here, falling through to the latest version
    default:
      return data
  }
}
