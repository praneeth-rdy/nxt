// Pure sync logic: turn local state into sync items, pick what needs pushing, and fold pulled rows back in.
// No network and no Supabase here, so it is unit-tested directly (tests/sync.test.ts). See CLAUDE.md, "Sync".
import type { DayKey } from '@/lib/dates'
import { validHabit } from '@/lib/habits'
import type { Habit, HabitDay, List, PersistedData, Task } from '@/store/schema'

export const APP = 'nxt'

/**
 * Item kinds in `sync_items` for app 'nxt':
 * - `task`     id = task id, data = the Task
 * - `list`     id = list id, data = the List
 * - `done`     id = device id, data = { log, imported } (each { 'YYYY-MM-DD': count }): one per browser, written only by it;
 *              `imported` holds counts from an imported backup (see allDone in src/store/data.ts)
 * - `habit`    id = habit id, data = the Habit (name, start day, rules over time)
 * - `habit_day` id = `<habitId>:<YYYY-MM-DD>`, data = { count }: one row per habit per day, so days merge separately
 * Settings (theme, haptics, reduce motion) stay per device and never sync.
 */
export type Kind = 'task' | 'list' | 'done' | 'habit' | 'habit_day'

export interface SyncItem {
  kind: string
  id: string
  data: unknown
  deleted: boolean
  /** Client edit time, ms since epoch. Last writer wins on this. */
  updated_at: number
}

export interface RemoteRow extends SyncItem {
  server_updated_at: string
}

export const itemKey = (kind: string, id: string) => `${kind}:${id}`

const KIND_RE = /^[a-z][a-z0-9_]{0,31}$/
/** What the server accepts: kind pattern, id 1–64 chars, data under 1 MB. */
export function isSendable(item: SyncItem): boolean {
  if (!KIND_RE.test(item.kind) || item.id.length < 1 || item.id.length > 64) return false
  return item.data == null || JSON.stringify(item.data).length < 1_000_000
}

/** Every local item as it would be stored remotely, including tombstones. */
export function localItems(data: PersistedData, deviceId: string): SyncItem[] {
  const items: SyncItem[] = []
  for (const t of data.tasks) items.push({ kind: 'task', id: t.id, data: t, deleted: false, updated_at: t.updatedAt })
  for (const l of data.lists) items.push({ kind: 'list', id: l.id, data: l, deleted: false, updated_at: l.updatedAt })
  for (const h of data.habits ?? []) items.push({ kind: 'habit', id: h.id, data: h, deleted: false, updated_at: h.updatedAt })
  for (const [k, d] of Object.entries(data.habitDays ?? {})) items.push({ kind: 'habit_day', id: k, data: d.dismissed ? { count: d.count, dismissed: true } : { count: d.count }, deleted: false, updated_at: d.updatedAt })
  for (const [k, at] of Object.entries(data.tombstones)) {
    const i = k.indexOf(':')
    if (i > 0) items.push({ kind: k.slice(0, i), id: k.slice(i + 1), data: null, deleted: true, updated_at: at })
  }
  if (data.doneLogUpdatedAt > 0) items.push({ kind: 'done', id: deviceId, data: { log: data.doneLog, imported: data.importedDone ?? {} }, deleted: false, updated_at: data.doneLogUpdatedAt })
  return items.filter(isSendable)
}

/** Items whose current edit time differs from what was last pushed or pulled. */
export function pendingItems(items: SyncItem[], synced: Record<string, number>): SyncItem[] {
  return items.filter((it) => synced[itemKey(it.kind, it.id)] !== it.updated_at)
}

export interface ApplyResult {
  /** Store patch, or undefined when nothing changed. */
  data?: Partial<PersistedData>
  /** Keys now in step with the server (remote applied, or remote equal to local), with their edit time. */
  synced: Record<string, number>
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const validTask = (d: unknown): d is Task => isObj(d) && typeof d.title === 'string'
const validList = (d: unknown): d is List => isObj(d) && typeof d.name === 'string'

/**
 * Fold pulled rows into local state. A row wins only when its `updated_at` is newer than the local copy
 * (the item itself or its tombstone). Rows for this device's own `done` log and unknown kinds are skipped.
 */
export function applyRows(data: PersistedData, rows: RemoteRow[], deviceId: string): ApplyResult {
  // Newest row per key wins within a batch.
  const latest = new Map<string, RemoteRow>()
  for (const r of rows) {
    const k = itemKey(r.kind, r.id)
    const seen = latest.get(k)
    if (!seen || r.updated_at > seen.updated_at) latest.set(k, r)
  }

  const tasks = new Map(data.tasks.map((t) => [t.id, t]))
  const lists = new Map(data.lists.map((l) => [l.id, l]))
  const habits = new Map((data.habits ?? []).map((h) => [h.id, h]))
  const habitDays = { ...(data.habitDays ?? {}) }
  const tombstones = { ...data.tombstones }
  const otherDoneLogs = { ...data.otherDoneLogs }
  const otherImportedDone = { ...data.otherImportedDone }
  let changedTasks = false
  let changedLists = false
  let changedTombs = false
  let changedDone = false
  let changedHabits = false
  let changedHabitDays = false
  const synced: Record<string, number> = {}

  for (const [k, r] of latest) {
    if (r.kind === 'task' || r.kind === 'list') {
      const map: Map<string, Task | List> = r.kind === 'task' ? tasks : lists
      const localAt = map.get(r.id)?.updatedAt ?? tombstones[k] ?? -Infinity
      if (r.updated_at < localAt) continue
      synced[k] = r.updated_at
      if (r.updated_at === localAt) continue
      if (r.deleted) {
        map.delete(r.id)
        tombstones[k] = r.updated_at
        changedTombs = true
      } else {
        if (r.kind === 'task' ? !validTask(r.data) : !validList(r.data)) {
          delete synced[k]
          continue
        }
        map.set(r.id, { ...(r.data as Task | List), id: r.id, updatedAt: r.updated_at })
        if (k in tombstones) {
          delete tombstones[k]
          changedTombs = true
        }
      }
      if (r.kind === 'task') changedTasks = true
      else changedLists = true
    } else if (r.kind === 'habit' || r.kind === 'habit_day') {
      const isHabit = r.kind === 'habit'
      const localAt = (isHabit ? habits.get(r.id)?.updatedAt : habitDays[r.id]?.updatedAt) ?? tombstones[k] ?? -Infinity
      if (r.updated_at < localAt) continue
      synced[k] = r.updated_at
      if (r.updated_at === localAt) continue
      if (r.deleted) {
        if (isHabit) habits.delete(r.id)
        else delete habitDays[r.id]
        tombstones[k] = r.updated_at
        changedTombs = true
      } else {
        const count = isObj(r.data) && typeof r.data.count === 'number' && r.data.count >= 0 ? Math.floor(r.data.count) : undefined
        if (isHabit ? !validHabit(r.data) : count === undefined || r.id.indexOf(':') < 1) {
          delete synced[k]
          continue
        }
        if (isHabit) habits.set(r.id, { ...(r.data as Habit), id: r.id, updatedAt: r.updated_at })
        else habitDays[r.id] = { count: count!, ...(isObj(r.data) && r.data.dismissed === true ? { dismissed: true } : {}), updatedAt: r.updated_at } satisfies HabitDay
        if (k in tombstones) {
          delete tombstones[k]
          changedTombs = true
        }
      }
      if (isHabit) changedHabits = true
      else changedHabitDays = true
    } else if (r.kind === 'done') {
      if (r.id === deviceId) continue
      synced[k] = r.updated_at
      const counts = (x: unknown) => (isObj(x) ? Object.fromEntries(Object.entries(x).filter(([, n]) => typeof n === 'number')) as Record<DayKey, number> : undefined)
      const log = isObj(r.data) ? counts(r.data.log) : undefined
      const imported = isObj(r.data) ? counts(r.data.imported) : undefined
      if (r.deleted || !log) delete otherDoneLogs[r.id]
      else otherDoneLogs[r.id] = log
      if (r.deleted || !imported || Object.keys(imported).length === 0) delete otherImportedDone[r.id]
      else otherImportedDone[r.id] = imported
      changedDone = true
    }
  }

  const patch: Partial<PersistedData> = {}
  if (changedTasks) patch.tasks = [...tasks.values()]
  if (changedLists) patch.lists = [...lists.values()]
  if (changedHabits) patch.habits = [...habits.values()]
  if (changedHabitDays) patch.habitDays = habitDays
  if (changedTombs) patch.tombstones = tombstones
  if (changedDone) {
    patch.otherDoneLogs = otherDoneLogs
    patch.otherImportedDone = otherImportedDone
  }
  return { data: Object.keys(patch).length ? patch : undefined, synced }
}
