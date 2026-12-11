import { create } from 'zustand'
import type { NewTask } from './data'

interface UIState {
  quickAdd: { open: boolean; defaults?: Partial<NewTask> }
  editingId: string | null
  /** Task waiting for a "later" choice. onCancel runs if the menu closes without one. */
  later: { id: string; onCancel?: () => void } | null
  commandOpen: boolean
  /** Non-zero while the "all cleared" moment is showing. */
  celebration: number
  openQuickAdd: (defaults?: Partial<NewTask>) => void
  closeQuickAdd: () => void
  edit: (id: string | null) => void
  askLater: (id: string, onCancel?: () => void) => void
  closeLater: (cancelled: boolean) => void
  setCommandOpen: (open: boolean) => void
  celebrate: () => void
  endCelebration: () => void
}

export const useUI = create<UIState>()((set, get) => ({
  quickAdd: { open: false },
  editingId: null,
  later: null,
  commandOpen: false,
  celebration: 0,
  openQuickAdd: (defaults) => set({ quickAdd: { open: true, defaults } }),
  closeQuickAdd: () => set({ quickAdd: { open: false } }),
  edit: (id) => set({ editingId: id }),
  askLater: (id, onCancel) => set({ later: { id, onCancel } }),
  closeLater: (cancelled) => {
    const l = get().later
    set({ later: null })
    if (cancelled) l?.onCancel?.()
  },
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  celebrate: () => set({ celebration: Date.now() }),
  endCelebration: () => set({ celebration: 0 }),
}))
