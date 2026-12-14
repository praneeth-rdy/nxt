// Pure sync logic: turn local state into sync items, pick what needs pushing, and fold pulled rows back in.
// No network and no Supabase here, so it is unit-tested directly (tests/sync.test.ts). See CLAUDE.md, "Sync".
import type { DayKey } from '@/lib/dates'
import type { List, PersistedData, Task } from '@/store/schema'
import { SYNCED_SETTINGS, type ThemePref, type SyncedSettings } from '@/store/settings'

export const APP = 'nxt'

/**
 * Item kinds in `sync_items` for app 'nxt':
 * - `task`     id = task id, data = the Task
 * - `list`     id = list id, data = the List
 * - `done`     id = device id, data = { log: { 'YYYY-MM-DD': count } }: one per browser, written only by it
 * - `settings` id = 'settings', data = { theme, haptics, reduceMotion }
 */
export type Kind = 'task' | 'list' | 'done' | 'settings'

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

export type SettingsSnapshot = SyncedSettings & { updatedAt: number }

export const itemKey = (kind: string, id: string) => `${kind}:${id}`

const KIND_RE = /^[a-z][a-z0-9_]{0,31}$/
/** What the server accepts: kind pattern, id 1–64 chars, data under 1 MB. */
export function isSendable(item: SyncItem): boolean {
  if (!KIND_RE.test(item.kind) || item.id.length < 1 || item.id.length > 64) return false
  return item.data == null || JSON.stringify(item.data).length < 1_000_000
}

/** Every local item as it would be stored remotely, including tombstones. */
export function localItems(data: PersistedData, settings: SettingsSnapshot, deviceId: string): SyncItem[] {
  const items: SyncItem[] = []
  for (const t of data.tasks) items.push({ kind: 'task', id: t.id, data: t, deleted: false, updated_at: t.updatedAt })
  for (const l of data.lists) items.push({ kind: 'list', id: l.id, data: l, deleted: false, updated_at: l.updatedAt })
  for (const [k, at] of Object.entries(data.tombstones)) {
    const i = k.indexOf(':')
    if (i > 0) items.push({ kind: k.slice(0, i), id: k.slice(i + 1), data: null, deleted: true, updated_at: at })
  }
  if (data.doneLogUpdatedAt > 0) items.push({ kind: 'done', id: deviceId, data: { log: data.doneLog }, deleted: false, updated_at: data.doneLogUpdatedAt })
  if (settings.updatedAt > 0) {
    const picked = Object.fromEntries(SYNCED_SETTINGS.map((k) => [k, settings[k]]))
    items.push({ kind: 'settings', id: 'settings', data: picked, deleted: false, updated_at: settings.updatedAt })
  }
  return items.filter(isSendable)
}

/** Items whose current edit time differs from what was last pushed or pulled. */
export function pendingItems(items: SyncItem[], synced: Record<string, number>): SyncItem[] {
  return items.filter((it) => synced[itemKey(it.kind, it.id)] !== it.updated_at)
}

export interface ApplyResult {
  /** Store patch, or undefined when nothing changed. */
  data?: Partial<PersistedData>
  settings?: Partial<SettingsSnapshot>
  /** Keys now in step with the server (remote applied, or remote equal to local), with their edit time. */
  synced: Record<string, number>
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const validTask = (d: unknown): d is Task => isObj(d) && typeof d.title === 'string'
const validList = (d: unknown): d is List => isObj(d) && typeof d.name === 'string'
const THEMES: ThemePref[] = ['system', 'light', 'dark']

/**
 * Fold pulled rows into local state. A row wins only when its `updated_at` is newer than the local copy
 * (the item itself or its tombstone). Rows for this device's own `done` log and unknown kinds are skipped.
 */
export function applyRows(data: PersistedData, settings: SettingsSnapshot, rows: RemoteRow[], deviceId: string): ApplyResult {
  // Newest row per key wins within a batch.
  const latest = new Map<string, RemoteRow>()
  for (const r of rows) {
    const k = itemKey(r.kind, r.id)
    const seen = latest.get(k)
    if (!seen || r.updated_at > seen.updated_at) latest.set(k, r)
  }

  const tasks = new Map(data.tasks.map((t) => [t.id, t]))
  const lists = new Map(data.lists.map((l) => [l.id, l]))
  const tombstones = { ...data.tombstones }
  const otherDoneLogs = { ...data.otherDoneLogs }
  let changedTasks = false
  let changedLists = false
  let changedTombs = false
  let changedDone = false
  let settingsPatch: Partial<SettingsSnapshot> | undefined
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
    } else if (r.kind === 'done') {
      if (r.id === deviceId) continue
      synced[k] = r.updated_at
      const log = isObj(r.data) && isObj(r.data.log) ? (r.data.log as Record<DayKey, number>) : undefined
      if (r.deleted || !log) delete otherDoneLogs[r.id]
      else otherDoneLogs[r.id] = Object.fromEntries(Object.entries(log).filter(([, n]) => typeof n === 'number'))
      changedDone = true
    } else if (r.kind === 'settings' && r.id === 'settings') {
      if (r.updated_at < settings.updatedAt) continue
      synced[k] = r.updated_at
      if (r.updated_at === settings.updatedAt || r.deleted || !isObj(r.data)) continue
      const d = r.data
      const patch: Partial<SettingsSnapshot> = { updatedAt: r.updated_at }
      if (THEMES.includes(d.theme as ThemePref)) patch.theme = d.theme as ThemePref
      if (typeof d.haptics === 'boolean') patch.haptics = d.haptics
      if (typeof d.reduceMotion === 'boolean') patch.reduceMotion = d.reduceMotion
      settingsPatch = patch
    }
  }

  const patch: Partial<PersistedData> = {}
  if (changedTasks) patch.tasks = [...tasks.values()]
  if (changedLists) patch.lists = [...lists.values()]
  if (changedTombs) patch.tombstones = tombstones
  if (changedDone) patch.otherDoneLogs = otherDoneLogs
  return { data: Object.keys(patch).length ? patch : undefined, settings: settingsPatch, synced }
}
