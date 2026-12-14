import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePref = 'system' | 'light' | 'dark'

interface SettingsState {
  theme: ThemePref
  haptics: boolean
  reduceMotion: boolean
  onboarded: boolean
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      haptics: true,
      reduceMotion: false,
      onboarded: false,
      set: (patch) => set(patch),
    }),
    { name: 'nxt:settings', partialize: ({ set: _set, ...rest }) => rest },
  ),
)
