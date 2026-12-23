// User actions that change data and give feedback (toast with undo, haptics).
// Views call these instead of the store directly so every path feels the same.
import { toast } from 'sonner'
import { useData, type LaterOption } from '@/store/data'
import { nextQueue } from '@/store/selectors'
import { useUI } from '@/store/ui'
import { copy } from './copy'
import { countOn, needFor, ruleFor } from './habits'
import { tapHaptic } from './haptics'

export function doneTask(id: string) {
  const wasQueued = nextQueue(useData.getState().tasks).some((t) => t.id === id)
  const prev = useData.getState().completeTask(id)
  if (!prev || prev.done) return
  tapHaptic()
  const next = nextQueue(useData.getState().tasks)[0]
  // Finishing the last thing on today's queue gets the full-screen moment.
  if (wasQueued && !next) {
    tapHaptic([10, 60, 18])
    useUI.getState().celebrate()
  }
  toast(copy.doneToast(next?.title.toLowerCase()), {
    id: `done-${id}`,
    action: { label: 'undo', onClick: () => useData.getState().uncompleteTask(id) },
  })
}

export function undoneTask(id: string) {
  useData.getState().uncompleteTask(id)
}

export function laterTask(id: string, option: LaterOption) {
  const prev = useData.getState().laterTask(id, option)
  if (!prev) return
  toast(copy.laterToast[option], {
    id: `later-${id}`,
    action: { label: 'undo', onClick: () => useData.getState().restoreTask(prev) },
  })
}

export function bringBack(id: string) {
  const prev = useData.getState().tasks.find((t) => t.id === id)
  useData.getState().bringBack(id)
  if (prev) toast(copy.backToast, { action: { label: 'undo', onClick: () => useData.getState().restoreTask(prev) } })
}

export function deleteTask(id: string) {
  const prev = useData.getState().deleteTask(id)
  if (!prev) return
  toast(copy.deletedToast, { action: { label: 'undo', onClick: () => useData.getState().restoreTask(prev) } })
}

/** Adds or removes one check for a habit on a day. A light haptic each time, a stronger one when it turns green. */
export function checkHabit(id: string, day: string, by: 1 | -1) {
  const before = useData.getState()
  const habit = before.habits.find((h) => h.id === id)
  if (!habit) return
  const prev = countOn(before.habitDays, id, day)
  before.checkHabit(id, day, by)
  const next = countOn(useData.getState().habitDays, id, day)
  if (next === prev) return
  const { need } = needFor(ruleFor(habit, day), day)
  tapHaptic(by > 0 && next >= need && prev < need ? [10, 40, 14] : 8)
}

export function deleteHabit(id: string) {
  const removed = useData.getState().deleteHabit(id)
  if (!removed) return
  toast(copy.habitDeletedToast, { action: { label: 'undo', onClick: () => useData.getState().restoreHabit(removed) } })
}

/** Gives up on a habit for a day: it shows missed right away. Undo from the toast, the check, or the menu. */
export function dismissHabit(id: string, day: string) {
  const { dismissHabit, habits } = useData.getState()
  const name = habits.find((h) => h.id === id)?.name
  dismissHabit(id, day, true)
  tapHaptic(8)
  toast(copy.habitDismissedToast(name ?? 'habit'), { action: { label: 'undo', onClick: () => useData.getState().dismissHabit(id, day, false) } })
}
