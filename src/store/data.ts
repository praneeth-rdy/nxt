import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { nanoid } from 'nanoid'
import { addDays, nextSaturday, set } from 'date-fns'
import { addDayKey, dayKey, todayKey, TONIGHT_HOUR, type DayKey } from '@/lib/dates'
import { migrate, SCHEMA_VERSION, type DataSnapshot, type List, type ListColor, type Task } from './schema'

export type LaterOption = 'tonight' | 'tomorrow' | 'weekend' | 'nextweek' | 'someday'

export type NewTask = Partial<Omit<Task, 'id' | 'createdAt' | 'done' | 'order'>> & { title: string }

interface DataState extends DataSnapshot {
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
  importData: (snapshot: DataSnapshot) => void
  resetAll: () => void
  seedSamples: () => void
}

const empty: DataSnapshot = { version: SCHEMA_VERSION, tasks: [], lists: [], doneLog: {} }

const bump = (log: Record<DayKey, number>, k: DayKey, by: number) => {
  const next = { ...log, [k]: Math.max(0, (log[k] ?? 0) + by) }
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

export const useData = create<DataState>()(
  persist(
    (setState, get) => ({
      ...empty,

      addTask: (t) => {
        const id = nanoid(10)
        setState((s) => ({
          tasks: [
            ...s.tasks,
            { priority: 0, ...t, id, title: t.title.trim(), done: false, createdAt: Date.now(), order: initialOrder(s.tasks, t) },
          ],
        }))
        return id
      },

      updateTask: (id, patch) => setState((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),

      completeTask: (id, now = new Date()) => {
        const prev = get().tasks.find((t) => t.id === id)
        if (!prev || prev.done) return prev
        setState((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: true, doneAt: now.getTime(), snoozedUntil: undefined } : t)),
          doneLog: bump(s.doneLog, dayKey(now), 1),
        }))
        return prev
      },

      uncompleteTask: (id) => {
        const prev = get().tasks.find((t) => t.id === id)
        if (!prev?.done) return
        setState((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: false, doneAt: undefined } : t)),
          doneLog: prev.doneAt ? bump(s.doneLog, dayKey(new Date(prev.doneAt)), -1) : s.doneLog,
        }))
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
        setState((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch, order: Date.now() } : t)) }))
        return prev
      },

      bringBack: (id) =>
        setState((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, day: todayKey(), someday: false, snoozedUntil: undefined, done: false, order: Math.min(0, ...s.tasks.map((x) => x.order)) - 1 } : t,
          ),
        })),

      deleteTask: (id) => {
        const prev = get().tasks.find((t) => t.id === id)
        setState((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }))
        return prev
      },

      restoreTask: (task) =>
        setState((s) => ({ tasks: s.tasks.some((t) => t.id === task.id) ? s.tasks.map((t) => (t.id === task.id ? task : t)) : [...s.tasks, task] })),

      reorder: (ids) => {
        const current = get().tasks.filter((t) => ids.includes(t.id))
        const slots = current.map((t) => t.order).sort((a, b) => a - b)
        const orderOf = new Map(ids.map((id, i) => [id, slots[i] ?? i]))
        setState((s) => ({ tasks: s.tasks.map((t) => (orderOf.has(t.id) ? { ...t, order: orderOf.get(t.id)! } : t)) }))
      },

      moveToDay: (id, day) =>
        setState((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, day, someday: day ? false : t.someday, snoozedUntil: undefined, order: Date.now() } : t)),
        })),

      addList: (name, emoji = '✦', color) => {
        const id = nanoid(8)
        setState((s) => ({
          lists: [...s.lists, { id, name: name.trim(), emoji, color: color ?? LIST_COLORS[s.lists.length % LIST_COLORS.length], order: s.lists.length }],
        }))
        return id
      },

      updateList: (id, patch) => setState((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),

      deleteList: (id) =>
        setState((s) => ({
          lists: s.lists.filter((l) => l.id !== id),
          tasks: s.tasks.map((t) => (t.listId === id ? { ...t, listId: undefined } : t)),
        })),

      importData: (snap) => setState({ tasks: snap.tasks, lists: snap.lists, doneLog: snap.doneLog ?? {}, version: SCHEMA_VERSION }),

      resetAll: () => setState({ ...empty }),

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
    }),
    {
      name: 'nxt:data',
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, from) => migrate(persisted, from) as DataState,
      partialize: (s) => ({ version: s.version, tasks: s.tasks, lists: s.lists, doneLog: s.doneLog }),
    },
  ),
)

export function exportSnapshot(): DataSnapshot {
  const { tasks, lists, doneLog } = useData.getState()
  return { version: SCHEMA_VERSION, tasks, lists, doneLog }
}

/** Light validation for imported JSON, so a bad file can't break the app. */
export function parseSnapshot(raw: unknown): DataSnapshot {
  const o = raw as Partial<DataSnapshot>
  if (!o || typeof o !== 'object' || !Array.isArray(o.tasks) || !Array.isArray(o.lists)) {
    throw new Error('This file is not an nxt export.')
  }
  const tasks = o.tasks.filter((t): t is Task => !!t && typeof t.id === 'string' && typeof t.title === 'string')
  const lists = o.lists.filter((l): l is List => !!l && typeof l.id === 'string' && typeof l.name === 'string')
  return { version: SCHEMA_VERSION, tasks, lists, doneLog: o.doneLog && typeof o.doneLog === 'object' ? o.doneLog : {} }
}
