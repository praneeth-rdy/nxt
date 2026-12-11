import { beforeEach, describe, expect, it } from 'vitest'
import { useData } from '../src/store/data'
import { laterGroups, nextQueue, todayTasks } from '../src/store/selectors'
import { computeStreak } from '../src/lib/streak'
import { todayKey } from '../src/lib/dates'

const s = () => useData.getState()

beforeEach(() => s().resetAll())

describe('next queue', () => {
  it('follows manual order, puts high priority on top, skips snoozed', () => {
    const today = todayKey()
    const a = s().addTask({ title: 'a', day: today })
    const b = s().addTask({ title: 'b', day: today })
    const c = s().addTask({ title: 'c', day: today, priority: 2 })
    expect(nextQueue(s().tasks).map((t) => t.id)).toEqual([c, a, b])

    s().laterTask(c, 'tonight', new Date(new Date().setHours(9, 0, 0, 0)))
    const nine = new Date(new Date().setHours(10, 0, 0, 0))
    expect(nextQueue(s().tasks, nine).map((t) => t.id)).toEqual([a, b])
    expect(todayTasks(s().tasks, nine)).toHaveLength(3)
    expect(laterGroups(s().tasks, nine)[0]).toMatchObject({ key: 'tonight' })

    s().reorder([b, a])
    expect(nextQueue(s().tasks, nine).map((t) => t.id)).toEqual([b, a])
  })

  it('done and undo keep the done log in step', () => {
    const id = s().addTask({ title: 'x', day: todayKey() })
    s().completeTask(id)
    expect(s().doneLog[todayKey()]).toBe(1)
    expect(nextQueue(s().tasks)).toHaveLength(0)
    s().uncompleteTask(id)
    expect(s().doneLog[todayKey()]).toBeUndefined()
    expect(nextQueue(s().tasks)).toHaveLength(1)
  })

  it('someday moves a task out of today', () => {
    const id = s().addTask({ title: 'x', day: todayKey() })
    s().laterTask(id, 'someday')
    expect(todayTasks(s().tasks)).toHaveLength(0)
    s().bringBack(id)
    expect(nextQueue(s().tasks)[0].id).toBe(id)
  })
})

describe('streak', () => {
  const now = new Date(2025, 11, 10, 12)
  it('counts consecutive days and survives an empty today', () => {
    const log = { '2025-12-07': 1, '2025-12-08': 2, '2025-12-09': 1 }
    expect(computeStreak(log, now)).toEqual({ current: 3, best: 3, doneToday: false })
    expect(computeStreak({ ...log, '2025-12-10': 1 }, now).current).toBe(4)
  })
  it('breaks after a missed day but remembers the best', () => {
    const log = { '2025-12-01': 1, '2025-12-02': 1, '2025-12-03': 1, '2025-12-10': 1 }
    expect(computeStreak(log, now)).toEqual({ current: 1, best: 3, doneToday: true })
  })
})
