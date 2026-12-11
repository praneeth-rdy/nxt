// User actions that change data and give feedback (toast with undo, haptics).
// Views call these instead of the store directly so every path feels the same.
import { toast } from 'sonner'
import { useData, type LaterOption } from '@/store/data'
import { nextQueue } from '@/store/selectors'
import { useUI } from '@/store/ui'
import { copy } from './copy'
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
