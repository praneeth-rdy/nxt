import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemePref = 'system' | 'light' | 'dark'

/** Settings that follow the person across synced devices. `onboarded` stays per browser. */
export const SYNCED_SETTINGS = ['theme', 'haptics', 'reduceMotion'] as const
export type SyncedSettings = Pick<SettingsState, (typeof SYNCED_SETTINGS)[number]>

interface SettingsState {
  theme: ThemePref
  haptics: boolean
  reduceMotion: boolean
  onboarded: boolean
  /** Last change to a synced setting (epoch ms); 0 = never changed. */
  updatedAt: number
  set: (patch: Partial<Omit<SettingsState, 'set' | 'updatedAt'>>) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      haptics: true,
      reduceMotion: false,
      onboarded: false,
      updatedAt: 0,
      set: (patch) => set(SYNCED_SETTINGS.some((k) => k in patch) ? { ...patch, updatedAt: Date.now() } : patch),
    }),
    { name: 'nxt:settings', partialize: ({ set: _set, ...rest }) => rest },
  ),
)
