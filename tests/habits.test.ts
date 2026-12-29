import { beforeEach, describe, expect, it } from 'vitest'
import { addDayKey, todayKey, weekdayLabel } from '../src/lib/dates'
import { addCounts, cleanRule, habitChecksByDay, habitStatus, isScheduled, nextScheduled, nextSlot, ruleFor, slotAt, slotsOf, slotsSummary, slotState, withRuleFrom } from '../src/lib/habits'
import { allDone, exportSnapshot, parseSnapshot, useData } from '../src/store/data'
import { migrate, SCHEMA_VERSION, type Habit, type PersistedData } from '../src/store/schema'
import { applyRows, localItems, type RemoteRow } from '../src/sync/merge'

const s = () => useData.getState()
beforeEach(() =>
  useData.setState({ tasks: [], lists: [], doneLog: {}, tombstones: {}, doneLogUpdatedAt: 0, otherDoneLogs: {}, importedDone: {}, otherImportedDone: {}, habits: [], habitDays: {} }),
)

// 2026-12-21 is a Monday, 2026-12-27 a Sunday.
const MON = '2026-12-21'
const SUN = '2026-12-27'
const TODAY = '2026-12-30'
const habit = (rules: Omit<Habit['rules'][number], 'from'>, startDay = '2026-12-01'): Habit => ({
  id: 'h',
  name: 'water',
  order: 0,
  startDay,
  rules: [{ ...rules, from: startDay }],
  createdAt: 0,
  updatedAt: 1,
})

describe('habit colours', () => {
  it('normal day with 4 a day: 0 red, 1–3 amber, 4 green', () => {
    const h = habit({ target: 4, offDays: [0], offMin: 2 })
    expect([0, 1, 2, 3, 4, 5].map((n) => habitStatus(h, n, MON, TODAY))).toEqual(['red', 'amber', 'amber', 'amber', 'green', 'green'])
  })

  it('exception day with a minimum of 2: 0 red, 1 amber, 2+ green', () => {
    const h = habit({ target: 4, offDays: [0], offMin: 2 })
    expect([0, 1, 2, 3, 4].map((n) => habitStatus(h, n, SUN, TODAY))).toEqual(['red', 'amber', 'green', 'green', 'green'])
  })

  it('a rest day (minimum 0) is green even with nothing done', () => {
    const h = habit({ target: 1, offDays: [0], offMin: 0 })
    expect(habitStatus(h, 0, SUN, TODAY)).toBe('green')
    expect(habitStatus(h, 0, MON, TODAY)).toBe('red')
  })

  it('today at 0 is pending, future and pre-start days are blank', () => {
    const h = habit({ target: 2, offDays: [], offMin: 0 }, '2026-12-10')
    expect(habitStatus(h, 0, TODAY, TODAY)).toBe('pending')
    expect(habitStatus(h, 1, TODAY, TODAY)).toBe('amber')
    expect(habitStatus(h, 0, addDayKey(TODAY, 1), TODAY)).toBe('blank')
    expect(habitStatus(h, 3, '2026-12-09', TODAY)).toBe('blank')
  })

  it('rule changes apply from their day on; earlier days keep the old rules', () => {
    const h = habit({ target: 4, offDays: [], offMin: 0 })
    h.rules = withRuleFrom(h.rules, { target: 2, offDays: [], offMin: 0 }, '2026-12-25')
    expect(ruleFor(h, MON).target).toBe(4)
    expect(ruleFor(h, '2026-12-25').target).toBe(2)
    expect(habitStatus(h, 2, MON, TODAY)).toBe('amber')
    expect(habitStatus(h, 2, '2026-12-26', TODAY)).toBe('green')
    // A second edit on the same day replaces that day's rule instead of stacking.
    h.rules = withRuleFrom(h.rules, { target: 3, offDays: [], offMin: 0 }, '2026-12-25')
    expect(h.rules.map((r) => [r.from, r.target])).toEqual([
      ['2026-12-01', 4],
      ['2026-12-25', 3],
    ])
  })

  it('keeps the exception minimum within the target', () => {
    const h = habit({ target: 4, offDays: [], offMin: 0 })
    h.rules = withRuleFrom(h.rules, { target: 2, offDays: [0, 0, 9], offMin: 5 }, '2026-12-25')
    expect(h.rules[1]).toEqual({ from: '2026-12-25', target: 2, offDays: [0], offMin: 2 })
  })

  it('weekday labels start on Monday', () => {
    expect(weekdayLabel(1)).toBe('mon')
    expect(weekdayLabel(0)).toBe('sun')
  })
})

describe('habit store', () => {
  const today = todayKey()

  it('checks up and down, never below 0', () => {
    const id = s().addHabit('pushups', { target: 3, offDays: [], offMin: 0 })
    s().checkHabit(id, today, 1)
    s().checkHabit(id, today, 1)
    s().checkHabit(id, today, -1)
    s().checkHabit(id, today, -1)
    s().checkHabit(id, today, -1)
    expect(s().habitDays[`${id}:${today}`].count).toBe(0)
  })

  it('rename keeps history; rename with reset clears it and restarts today', () => {
    const id = s().addHabit('read', { target: 1, offDays: [], offMin: 0 })
    const yesterday = addDayKey(today, -1)
    s().checkHabit(id, yesterday, 1)
    s().checkHabit(id, today, 1)
    s().renameHabit(id, 'read 10 pages')
    expect(s().habits[0].name).toBe('read 10 pages')
    expect(Object.keys(s().habitDays)).toHaveLength(2)

    s().renameHabit(id, 'read 20 pages', { resetHistory: true })
    expect(s().habits[0]).toMatchObject({ name: 'read 20 pages', startDay: today })
    expect(s().habits[0].rules).toHaveLength(1)
    expect(s().habitDays).toEqual({})
    expect(Object.keys(s().tombstones).sort()).toEqual([`habit_day:${id}:${yesterday}`, `habit_day:${id}:${today}`].sort())
  })

  it('delete buries the habit and its days; undo brings both back', () => {
    const id = s().addHabit('stretch', { target: 2, offDays: [], offMin: 0 })
    s().checkHabit(id, today, 1)
    const removed = s().deleteHabit(id)!
    expect(s().habits).toEqual([])
    expect(s().habitDays).toEqual({})
    expect(Object.keys(s().tombstones)).toEqual(expect.arrayContaining([`habit:${id}`, `habit_day:${id}:${today}`]))
    s().restoreHabit(removed)
    expect(s().habits.map((h) => h.id)).toEqual([id])
    expect(s().habitDays[`${id}:${today}`].count).toBe(1)
    expect(s().tombstones).toEqual({})
  })

  it('every habit check counts toward the streak activity', () => {
    const a = s().addHabit('a', { target: 4, offDays: [], offMin: 0 })
    s().checkHabit(a, today, 1)
    s().checkHabit(a, today, 1)
    const activity = addCounts(allDone(s()), habitChecksByDay(s().habits, s().habitDays))
    expect(activity[today]).toBe(2)
  })

  it('delete all data clears habits too', () => {
    const id = s().addHabit('a', { target: 1, offDays: [], offMin: 0 })
    s().checkHabit(id, today, 1)
    s().resetAll()
    expect(s().habits).toEqual([])
    expect(s().habitDays).toEqual({})
    expect(s().tombstones[`habit:${id}`]).toBeGreaterThan(0)
  })
})

describe('habit backups', () => {
  it('export → import keeps habits and their counts', () => {
    const today = todayKey()
    const id = s().addHabit('meditate', { target: 2, offDays: [0], offMin: 1 })
    s().checkHabit(id, today, 1)
    const backup = JSON.parse(JSON.stringify(exportSnapshot()))
    expect(backup.doneLog).toEqual({})
    s().resetAll()
    s().importData(parseSnapshot(backup))
    expect(s().habits.map((h) => h.name)).toEqual(['meditate'])
    expect(s().habitDays[`${id}:${today}`].count).toBe(1)
    expect(s().tombstones[`habit:${id}`]).toBeUndefined()
  })

  it('imports a backup from before habits', () => {
    const snap = parseSnapshot({ version: 3, tasks: [], lists: [], doneLog: {} })
    expect(snap.habits).toEqual([])
    s().importData(snap)
    expect(s().habits).toEqual([])
  })

  it('migration v3 → v4 keeps data and adds empty habits', () => {
    const v3 = { version: 3, tasks: [{ id: 't', title: 't', updatedAt: 5 }], lists: [], doneLog: { '2026-12-01': 1 }, tombstones: {}, importedDone: {}, otherImportedDone: {} }
    const out = migrate(v3, 3)
    expect(out).toMatchObject({ version: SCHEMA_VERSION, habits: [], habitDays: {}, doneLog: { '2026-12-01': 1 } })
    expect(out.tasks).toEqual(v3.tasks)
  })
})

describe('habit sync', () => {
  const base = (p: Partial<PersistedData> = {}): PersistedData => ({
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
  const row = (p: Partial<RemoteRow> & Pick<RemoteRow, 'kind' | 'id' | 'updated_at'>): RemoteRow => ({ data: null, deleted: false, server_updated_at: '2026-12-22T00:00:00Z', ...p })

  it('pushes habits, day counts and their tombstones', () => {
    const h = habit({ target: 2, offDays: [], offMin: 0 })
    const items = localItems(base({ habits: [h], habitDays: { [`h:${MON}`]: { count: 2, updatedAt: 7 } }, tombstones: { [`habit_day:h:${SUN}`]: 9 } }), 'dev')
    expect(items).toEqual(
      expect.arrayContaining([
        { kind: 'habit', id: 'h', data: h, deleted: false, updated_at: 1 },
        { kind: 'habit_day', id: `h:${MON}`, data: { count: 2 }, deleted: false, updated_at: 7 },
        { kind: 'habit_day', id: `h:${SUN}`, data: null, deleted: true, updated_at: 9 },
      ]),
    )
  })

  it('pulls the newer copy per day and respects tombstones', () => {
    const local = base({ habits: [habit({ target: 2, offDays: [], offMin: 0 })], habitDays: { [`h:${MON}`]: { count: 1, updatedAt: 10 } }, tombstones: { [`habit_day:h:${SUN}`]: 50 } })
    const { data } = applyRows(
      local,
      [
        row({ kind: 'habit_day', id: `h:${MON}`, data: { count: 2 }, updated_at: 20 }),
        row({ kind: 'habit_day', id: `h:${SUN}`, data: { count: 3 }, updated_at: 40 }),
        row({ kind: 'habit_day', id: `h:${TODAY}`, data: { count: -1 }, updated_at: 40 }),
        row({ kind: 'habit', id: 'h2', data: { ...habit({ target: 1, offDays: [], offMin: 0 }), id: 'h2', name: 'run' }, updated_at: 30 }),
      ],
      'dev',
    )
    expect(data?.habitDays).toEqual({ [`h:${MON}`]: { count: 2, updatedAt: 20 } })
    expect(data?.habits?.map((h) => h.name)).toEqual(['water', 'run'])
  })

  it('a remote delete removes the habit', () => {
    const { data } = applyRows(base({ habits: [habit({ target: 1, offDays: [], offMin: 0 })] }), [row({ kind: 'habit', id: 'h', deleted: true, updated_at: 5 })], 'dev')
    expect(data?.habits).toEqual([])
    expect(data?.tombstones).toEqual({ 'habit:h': 5 })
  })
})

describe('time of day', () => {
  const at = (h: number) => new Date(2026, 11, 22, h, 30)
  it('splits the day into morning, afternoon and evening; late night is still evening', () => {
    expect([4, 5, 11, 12, 16, 17, 23].map((h) => slotAt(at(h)))).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening'])
  })
  it('anytime and current or passed slots come first; slots ahead wait for later', () => {
    expect(slotState(undefined, at(8))).toBe('now')
    expect(slotState('morning', at(8))).toBe('now')
    expect(slotState('evening', at(8))).toBe('later')
    expect(slotState('morning', at(20))).toBe('now')
    expect(slotState('morning', at(2))).toBe('later')
  })
  it('each repetition can have its own time; the habit goes by its next unchecked one', () => {
    const id = s().addHabit('twice a day', { target: 2, offDays: [], offMin: 0 }, ['morning', 'evening'])
    const h = s().habits[0]
    expect(h.slots).toEqual(['morning', 'evening'])
    expect(nextSlot(h, 0, 2)).toBe('morning')
    expect(nextSlot(h, 1, 2)).toBe('evening')
    expect(nextSlot(h, 2, 2)).toBeUndefined()
    // At 9 am: first one now; after it's checked, the evening one waits for later.
    expect(slotState(nextSlot(h, 0, 2), at(9))).toBe('now')
    expect(slotState(nextSlot(h, 1, 2), at(9))).toBe('later')
    expect(slotState(nextSlot(h, 1, 2), at(19))).toBe('now')
    expect(slotsSummary(slotsOf(h, 2))).toBe('morning · evening')

    const before = h.updatedAt
    s().setHabitSlots(id, [null, null])
    expect(s().habits[0]).not.toHaveProperty('slots')
    expect(s().habits[0].updatedAt).toBeGreaterThan(before)
  })

  it('an older single time of day applies to every repetition', () => {
    const h = { ...habit({ target: 3, offDays: [], offMin: 0 }), slot: 'evening' as const }
    expect(slotsOf(h, 3)).toEqual(['evening', 'evening', 'evening'])
    expect(slotsSummary(slotsOf(h, 3))).toBe('evening')
    expect(slotsSummary(['morning', 'afternoon', 'afternoon', null])).toBe('morning · afternoon ×2 · anytime')
    expect(parseSnapshot({ version: 4, tasks: [], lists: [], doneLog: {}, habits: [h] }).habits?.[0]).toMatchObject({ slots: ['evening', 'evening', 'evening'] })
  })

  it('a backup with an unknown slot imports as anytime', () => {
    const h = { ...habit({ target: 1, offDays: [], offMin: 0 }), slot: 'midnight' }
    const parsed = parseSnapshot({ version: 4, tasks: [], lists: [], doneLog: {}, habits: [h] }).habits?.[0]
    expect(parsed).not.toHaveProperty('slot')
    expect(parsed).not.toHaveProperty('slots')
  })
})

describe('dismiss for today', () => {
  it('shows missed right away, even today and with some done; reaching the target still wins', () => {
    const h = habit({ target: 4, offDays: [], offMin: 0 })
    expect(habitStatus(h, 0, TODAY, TODAY, true)).toBe('red')
    expect(habitStatus(h, 2, TODAY, TODAY, true)).toBe('red')
    expect(habitStatus(h, 4, TODAY, TODAY, true)).toBe('green')
    expect(habitStatus(h, 0, addDayKey(TODAY, 1), TODAY, true)).toBe('blank')
  })

  it('dismiss and bring back stamp the day; checking one more takes the dismissal back', () => {
    const today = todayKey()
    const id = s().addHabit('no junk food', { target: 1, offDays: [], offMin: 0 })
    s().dismissHabit(id, today, true)
    const k = `${id}:${today}`
    expect(s().habitDays[k]).toMatchObject({ count: 0, dismissed: true })
    const t1 = s().habitDays[k].updatedAt
    s().dismissHabit(id, today, false)
    expect(s().habitDays[k]).not.toHaveProperty('dismissed')
    expect(s().habitDays[k].updatedAt).toBeGreaterThan(t1)
    s().dismissHabit(id, today, true)
    s().checkHabit(id, today, 1)
    expect(s().habitDays[k]).toEqual({ count: 1, updatedAt: expect.any(Number) })
  })

  it('syncs and backs up the dismissal', () => {
    const local = { version: SCHEMA_VERSION, tasks: [], lists: [], doneLog: {}, tombstones: {}, doneLogUpdatedAt: 0, otherDoneLogs: {}, importedDone: {}, otherImportedDone: {}, habits: [habit({ target: 1, offDays: [], offMin: 0 })], habitDays: { [`h:${MON}`]: { count: 0, dismissed: true, updatedAt: 3 } } }
    expect(localItems(local, 'dev')).toContainEqual({ kind: 'habit_day', id: `h:${MON}`, data: { count: 0, dismissed: true }, deleted: false, updated_at: 3 })
    const { data } = applyRows({ ...local, habitDays: {} }, [{ kind: 'habit_day', id: `h:${SUN}`, data: { count: 0, dismissed: true }, deleted: false, updated_at: 9, server_updated_at: '2026-12-23T00:00:00Z' }], 'dev')
    expect(data?.habitDays?.[`h:${SUN}`]).toEqual({ count: 0, dismissed: true, updatedAt: 9 })
    const snap = parseSnapshot({ version: 4, tasks: [], lists: [], doneLog: {}, habits: local.habits, habitDays: local.habitDays })
    expect(snap.habitDays?.[`h:${MON}`]).toMatchObject({ dismissed: true })
  })
})

describe('weekly and monthly', () => {
  const weekly = (weekDays: number[]): Habit => ({ ...habit({ target: 1, offDays: [], offMin: 0 }), rules: [cleanRule({ target: 3, offDays: [0], offMin: 1, freq: 'weekly', weekDays }, '2026-12-01')] })
  const monthly = (monthDay: number, from = '2026-01-01'): Habit => ({ ...habit({ target: 1, offDays: [], offMin: 0 }, from), rules: [cleanRule({ target: 1, offDays: [], offMin: 0, freq: 'monthly', monthDay }, from)] })

  it('weekly is one check on its weekdays and nothing on the others', () => {
    const h = weekly([1, 4]) // mon, thu
    expect(h.rules[0]).toMatchObject({ target: 1, offDays: [], offMin: 0, freq: 'weekly', weekDays: [1, 4] })
    expect(habitStatus(h, 0, MON, TODAY)).toBe('red')
    expect(habitStatus(h, 1, MON, TODAY)).toBe('green')
    expect(habitStatus(h, 0, '2026-12-22', TODAY)).toBe('none') // tue
    expect(habitStatus(h, 0, '2026-12-24', TODAY)).toBe('red') // thu
    expect(nextScheduled(h, '2026-12-22')).toBe('2026-12-24')
  })

  it('monthly falls on the last day in shorter months', () => {
    const h = monthly(31)
    expect(isScheduled(h.rules[0], '2026-01-31')).toBe(true)
    expect(isScheduled(h.rules[0], '2026-02-28')).toBe(true)
    expect(isScheduled(h.rules[0], '2026-02-27')).toBe(false)
    expect(isScheduled(h.rules[0], '2028-02-29')).toBe(true) // leap year
    expect(isScheduled(h.rules[0], '2026-04-30')).toBe(true)
    expect(nextScheduled(h, '2026-02-01')).toBe('2026-02-28')
    expect(habitStatus(h, 0, '2026-03-30', '2026-04-05')).toBe('none')
    expect(habitStatus(h, 0, '2026-03-31', '2026-04-05')).toBe('red')
    expect(isScheduled(monthly(15).rules[0], '2026-06-15')).toBe(true)
  })

  it('switching to weekly applies from today; past daily days keep their colours', () => {
    const h = habit({ target: 2, offDays: [], offMin: 0 })
    h.rules = withRuleFrom(h.rules, { target: 1, offDays: [], offMin: 0, freq: 'weekly', weekDays: [1] }, '2026-12-25')
    expect(habitStatus(h, 1, '2026-12-22', TODAY)).toBe('amber') // daily, 1 of 2
    expect(habitStatus(h, 0, '2026-12-29', TODAY)).toBe('none') // tue, weekly on mon
    expect(habitStatus(h, 0, '2026-12-28', TODAY)).toBe('red') // mon
  })

  it('a weekly rule with no days falls back to the weekday it starts on; backups keep the frequency', () => {
    expect(cleanRule({ target: 1, offDays: [], offMin: 0, freq: 'weekly', weekDays: [] }, MON)).toMatchObject({ weekDays: [1] })
    const parsed = parseSnapshot({ version: 4, tasks: [], lists: [], doneLog: {}, habits: [monthly(31)] }).habits?.[0]
    expect(parsed?.rules[0]).toMatchObject({ freq: 'monthly', monthDay: 31 })
  })
})
