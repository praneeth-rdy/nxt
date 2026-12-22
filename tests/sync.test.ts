import { beforeEach, describe, expect, it, vi } from 'vitest'
import { allDone, useData } from '../src/store/data'
import { migrate, SCHEMA_VERSION, TOMBSTONE_TTL_MS, type PersistedData, type Task } from '../src/store/schema'
import { applyRows, localItems, pendingItems, type RemoteRow } from '../src/sync/merge'
import { authCookieName, hasAuthCookie } from '../src/sync/config'
import { todayKey } from '../src/lib/dates'

const s = () => useData.getState()
beforeEach(() => useData.setState({ tasks: [], lists: [], doneLog: {}, tombstones: {}, doneLogUpdatedAt: 0, otherDoneLogs: {}, importedDone: {}, otherImportedDone: {}, habits: [], habitDays: {} }))

const task = (id: string, updatedAt: number, extra: Partial<Task> = {}): Task => ({
  id,
  title: id,
  priority: 0,
  done: false,
  order: 0,
  createdAt: 1,
  updatedAt,
  ...extra,
})
const state = (p: Partial<PersistedData> = {}): PersistedData => ({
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
  ...p,
})
const row = (p: Partial<RemoteRow> & Pick<RemoteRow, 'kind' | 'id' | 'updated_at'>): RemoteRow => ({
  data: null,
  deleted: false,
  server_updated_at: '2026-12-14T00:00:00Z',
  ...p,
})

describe('migration v1 → v2', () => {
  it('keeps every task and list and adds edit times and sync fields', () => {
    const v1 = {
      version: 1,
      tasks: [
        { id: 'a', title: 'a', priority: 0, done: false, order: 1, createdAt: 100, notes: 'keep me', listId: 'l1', day: '2026-12-14' },
        { id: 'b', title: 'b', priority: 2, done: true, doneAt: 500, order: 2, createdAt: 200 },
      ],
      lists: [{ id: 'l1', name: 'gym', emoji: '💪', color: 'lime', order: 0 }],
      doneLog: { '2026-12-13': 2 },
    }
    const out = migrate(v1, 1, 999)
    expect(out.version).toBe(SCHEMA_VERSION)
    expect(out.tasks).toEqual([
      { ...v1.tasks[0], updatedAt: 100 },
      { ...v1.tasks[1], updatedAt: 500 },
    ])
    expect(out.lists).toEqual([{ ...v1.lists[0], updatedAt: 999 }])
    expect(out.doneLog).toEqual({ '2026-12-13': 2 })
    expect(out).toMatchObject({ tombstones: {}, otherDoneLogs: {}, doneLogUpdatedAt: 999 })
  })

  it('handles empty or missing data', () => {
    expect(migrate(undefined, 0, 5)).toMatchObject({ tasks: [], lists: [], tombstones: {}, doneLogUpdatedAt: 0, importedDone: {}, otherImportedDone: {}, habits: [], habitDays: {}, version: SCHEMA_VERSION })
  })
})

describe('store edits for sync', () => {
  it('stamps updatedAt on edits and leaves a tombstone on delete', () => {
    const id = s().addTask({ title: 'x' })
    const t0 = s().tasks[0].updatedAt
    expect(t0).toBeGreaterThan(0)
    s().updateTask(id, { title: 'y' })
    expect(s().tasks[0].updatedAt).toBeGreaterThanOrEqual(t0)
    const prev = s().deleteTask(id)!
    expect(s().tasks).toHaveLength(0)
    expect(s().tombstones[`task:${id}`]).toBeGreaterThan(0)
    s().restoreTask(prev)
    expect(s().tombstones[`task:${id}`]).toBeUndefined()
  })

  it('edits and deletes in the same millisecond still count as newer', () => {
    vi.useFakeTimers({ now: 5_000 })
    try {
      const id = s().addTask({ title: 'x' })
      s().updateTask(id, { title: 'y' })
      expect(s().tasks[0].updatedAt).toBe(5_001)
      const prev = s().deleteTask(id)!
      expect(s().tombstones[`task:${id}`]).toBe(5_002)
      s().restoreTask(prev)
      expect(s().tasks[0].updatedAt).toBe(5_003)
    } finally {
      vi.useRealTimers()
    }
  })

  it('deleting a list buries it and edits its tasks', () => {
    const l = s().addList('gym')
    s().addTask({ title: 'x', listId: l })
    s().deleteList(l)
    expect(s().tombstones[`list:${l}`]).toBeGreaterThan(0)
    expect(s().tasks[0].listId).toBeUndefined()
  })

  it('reset and import bury what disappears', () => {
    const a = s().addTask({ title: 'a' })
    const b = s().addTask({ title: 'b' })
    s().importData({ version: 2, tasks: [{ ...s().tasks.find((t) => t.id === b)! }], lists: [], doneLog: {} })
    expect(Object.keys(s().tombstones)).toEqual([`task:${a}`])
    s().resetAll()
    expect(Object.keys(s().tombstones).sort()).toEqual([`task:${a}`, `task:${b}`].sort())
  })

  it('importing a backup while synced never counts other devices twice', () => {
    // Device B counts 2 on the 13th and 1 on the 14th. The backup was exported here, so its totals include B.
    useData.setState({ otherDoneLogs: { devB: { '2026-12-13': 2, '2026-12-14': 1 } }, doneLog: { '2026-12-13': 1 } })
    const backup = { version: 3, tasks: [], lists: [], doneLog: allDone(s()) }
    expect(backup.doneLog).toEqual({ '2026-12-13': 3, '2026-12-14': 1 })
    s().importData(backup)
    expect(s().doneLog).toEqual({})
    expect(s().importedDone).toEqual({ '2026-12-13': 3, '2026-12-14': 1 })
    expect(allDone(s())).toEqual({ '2026-12-13': 3, '2026-12-14': 1 })
    // Finishing something here after the import adds on top.
    s().completeTask(s().addTask({ title: 'x' }), new Date(2026, 11, 14, 12))
    expect(allDone(s())).toEqual({ '2026-12-13': 3, '2026-12-14': 2 })
  })

  it('prunes old tombstones', () => {
    useData.setState({ tombstones: { 'task:old': 1, 'task:new': 10 + TOMBSTONE_TTL_MS } })
    s().pruneTombstones(20 + TOMBSTONE_TTL_MS)
    expect(Object.keys(s().tombstones)).toEqual(['task:new'])
  })

  it('streak counts other devices, and undo here can cancel a done there', () => {
    const today = todayKey()
    useData.setState({ otherDoneLogs: { dev2: { [today]: 1 } } })
    const id = s().addTask({ title: 'x' })
    useData.setState({ tasks: s().tasks.map((t) => ({ ...t, done: true, doneAt: Date.now() })) })
    s().uncompleteTask(id)
    expect(s().doneLog[today]).toBe(-1)
    expect(allDone(s())[today]).toBeUndefined()
    s().completeTask(id)
    expect(allDone(s())[today]).toBe(1)
  })
})

describe('merge', () => {
  it('lists local items, tombstones and the own done log, never settings', () => {
    const items = localItems(
      state({ tasks: [task('t1', 5)], tombstones: { 'list:l9': 7 }, doneLog: { '2026-12-14': 1 }, doneLogUpdatedAt: 8 }),
      'dev1',
    )
    expect(items.map((i) => [i.kind, i.id, i.deleted, i.updated_at])).toEqual([
      ['task', 't1', false, 5],
      ['list', 'l9', true, 7],
      ['done', 'dev1', false, 8],
    ])
  })

  it('skips items the server would reject', () => {
    const items = localItems(state({ tasks: [task('x'.repeat(65), 1), task('ok', 1, { notes: 'n'.repeat(1_000_001) })] }), 'dev1')
    expect(items).toEqual([])
  })

  it('pending = edit time differs from what was synced', () => {
    const items = localItems(state({ tasks: [task('a', 5), task('b', 6)] }), 'd')
    expect(pendingItems(items, { 'task:a': 5, 'task:b': 4 }).map((i) => i.id)).toEqual(['b'])
  })

  it('edits made while the engine was not loaded are pushed when it starts', () => {
    // Last session pushed two tasks and recorded them (as the engine does in localStorage['nxt:sync']).
    const a = s().addTask({ title: 'a' })
    const b = s().addTask({ title: 'b' })
    const keep = s().addTask({ title: 'unchanged' })
    const synced = Object.fromEntries(localItems(s(), 'dev1').map((it) => [`${it.kind}:${it.id}`, it.updated_at]))
    expect(pendingItems(localItems(s(), 'dev1'), synced)).toEqual([])

    // Offline, no engine: edit one, delete one, add one, add a list.
    const later = Date.now() + 1000
    useData.setState({ tasks: s().tasks.map((t) => (t.id === a ? { ...t, title: 'a2', updatedAt: later } : t)) })
    s().deleteTask(b)
    const c = s().addTask({ title: 'c' })
    const l = s().addList('new list')

    // On start the engine diffs everything against what it recorded, not just changes it saw.
    const pending = pendingItems(localItems(s(), 'dev1'), synced)
    expect(pending.map((it) => `${it.kind}:${it.id}:${it.deleted}`).sort()).toEqual(
      [`task:${a}:false`, `task:${b}:true`, `task:${c}:false`, `list:${l}:false`].sort(),
    )
    expect(pending.some((it) => it.id === keep)).toBe(false)
  })

  it('newer remote wins, older remote is ignored', () => {
    const local = state({ tasks: [task('a', 10, { title: 'local a' }), task('b', 10, { title: 'local b' })] })
    const res = applyRows(
      local,
      [row({ kind: 'task', id: 'a', updated_at: 20, data: task('a', 20, { title: 'remote a' }) }), row({ kind: 'task', id: 'b', updated_at: 5, data: task('b', 5, { title: 'old b' }) })],
      'd',
    )
    expect(res.data!.tasks!.map((t) => t.title)).toEqual(['remote a', 'local b'])
    expect(res.synced).toEqual({ 'task:a': 20 })
  })

  it('applies remote tombstones and respects local ones', () => {
    const local = state({ tasks: [task('a', 10)], tombstones: { 'task:z': 50 } })
    const res = applyRows(
      local,
      [row({ kind: 'task', id: 'a', updated_at: 11, deleted: true }), row({ kind: 'task', id: 'z', updated_at: 40, data: task('z', 40) })],
      'd',
    )
    expect(res.data!.tasks).toEqual([])
    expect(res.data!.tombstones).toEqual({ 'task:z': 50, 'task:a': 11 })
  })

  it('a newer remote copy revives a locally deleted item', () => {
    const res = applyRows(state({ tombstones: { 'task:a': 10 } }), [row({ kind: 'task', id: 'a', updated_at: 12, data: task('a', 12) })], 'd')
    expect(res.data!.tasks!.map((t) => t.id)).toEqual(['a'])
    expect(res.data!.tombstones).toEqual({})
  })

  it('keeps the newest row per item within a batch and marks equal copies as synced', () => {
    const res = applyRows(
      state({ tasks: [task('same', 7)] }),
      [
        row({ kind: 'task', id: 'a', updated_at: 2, data: task('a', 2, { title: 'v2' }) }),
        row({ kind: 'task', id: 'a', updated_at: 3, data: task('a', 3, { title: 'v3' }) }),
        row({ kind: 'task', id: 'same', updated_at: 7, data: task('same', 7) }),
      ],
      'd',
    )
    expect(res.data!.tasks!.find((t) => t.id === 'a')!.title).toBe('v3')
    expect(res.synced).toEqual({ 'task:a': 3, 'task:same': 7 })
  })

  it('takes done logs from other devices only, and drops malformed rows', () => {
    const res = applyRows(
      state(),
      [
        row({ kind: 'done', id: 'me', updated_at: 1, data: { log: { '2026-12-14': 9 } } }),
        row({ kind: 'done', id: 'other', updated_at: 1, data: { log: { '2026-12-14': 2 } } }),
        row({ kind: 'task', id: 'bad', updated_at: 1, data: { nope: true } }),
        row({ kind: 'future_kind', id: 'x', updated_at: 1 }),
      ],
      'me',
    )
    expect(res.data).toEqual({ otherDoneLogs: { other: { '2026-12-14': 2 } }, otherImportedDone: {} })
  })

  it('ignores settings rows: settings stay per device', () => {
    const res = applyRows(state(), [row({ kind: 'settings', id: 'settings', updated_at: 6, data: { theme: 'dark' } })], 'd')
    expect(res).toEqual({ data: undefined, synced: {} })
  })
})

describe('streak counts across devices and imports', () => {
  const A = { '2026-12-10': 2, '2026-12-11': 1, '2026-12-12': 3 }

  it('(a) import on a fresh browser, then sign in where the account has the original device: not doubled', () => {
    // Fresh browser C imports a backup exported on device A.
    s().importData({ version: 3, tasks: [], lists: [], doneLog: { ...A } })
    expect(allDone(s())).toEqual(A)
    // Signing in pulls A's own row. C pushes { log: {}, imported: A }.
    const pulled = applyRows(s(), [row({ kind: 'done', id: 'devA', updated_at: 1, data: { log: A } })], 'devC')
    s().applySync(pulled.data!)
    expect(allDone(s())).toEqual(A)
    // Device A sees C's row the same way.
    const cRow = localItems(s(), 'devC').find((it) => it.kind === 'done')!
    expect(cRow.data).toEqual({ log: {}, imported: A })
    const onA = state({ doneLog: A })
    const seenOnA = applyRows(onA, [row({ kind: 'done', id: 'devC', updated_at: 2, data: cRow.data })], 'devA')
    expect(allDone({ ...onA, ...seenOnA.data })).toEqual(A)
    // New dones on either device still add up.
    s().completeTask(s().addTask({ title: 'x' }), new Date(2026, 11, 12, 12))
    expect(allDone(s())['2026-12-12']).toBe(4)
  })

  it('(b) import with no overlap on the account keeps every day', () => {
    s().importData({ version: 3, tasks: [], lists: [], doneLog: { ...A } })
    const other = { '2026-12-14': 2, '2026-12-15': 1 }
    s().applySync(applyRows(s(), [row({ kind: 'done', id: 'devE', updated_at: 1, data: { log: other } })], 'devC').data!)
    expect(allDone(s())).toEqual({ ...A, ...other })
  })

  it('(c) two devices without imports simply add up', () => {
    useData.setState({ doneLog: { '2026-12-10': 1, '2026-12-11': 2 } })
    s().applySync(applyRows(s(), [row({ kind: 'done', id: 'devB', updated_at: 1, data: { log: { '2026-12-10': 3, '2026-12-12': 1 } } })], 'devA').data!)
    expect(allDone(s())).toEqual({ '2026-12-10': 4, '2026-12-11': 2, '2026-12-12': 1 })
  })
})

describe('auth cookie check', () => {
  const url = 'https://hmvxrfhmjyzmqrkxyphv.supabase.co'
  it('derives the cookie name from the project URL', () => {
    expect(authCookieName(url)).toBe('sb-hmvxrfhmjyzmqrkxyphv-auth-token')
  })
  it('finds whole and chunked session cookies only', () => {
    expect(hasAuthCookie('a=1; sb-hmvxrfhmjyzmqrkxyphv-auth-token=base64-xyz', url)).toBe(true)
    expect(hasAuthCookie('sb-hmvxrfhmjyzmqrkxyphv-auth-token.0=base64-x; sb-hmvxrfhmjyzmqrkxyphv-auth-token.1=y', url)).toBe(true)
    expect(hasAuthCookie('sb-hmvxrfhmjyzmqrkxyphv-auth-token-code-verifier=z; other=1', url)).toBe(false)
    expect(hasAuthCookie('', url)).toBe(false)
    expect(hasAuthCookie('sb-x-auth-token=1', '')).toBe(false)
  })
})
