import { useSettings, type ThemePref } from '@/store/settings'

export const resolvesDark = (t: ThemePref) => t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)

/**
 * Switch theme with a circular reveal from the click point (View Transitions API).
 * Falls back to an instant switch where unsupported or when motion is reduced.
 */
export function setTheme(theme: ThemePref, origin?: { x: number; y: number }) {
  const apply = () => {
    useSettings.getState().set({ theme })
    document.documentElement.classList.toggle('dark', resolvesDark(theme))
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || useSettings.getState().reduceMotion
  if (!document.startViewTransition || reduced || resolvesDark(theme) === document.documentElement.classList.contains('dark')) return apply()
  const root = document.documentElement.style
  root.setProperty('--vt-x', `${origin?.x ?? innerWidth / 2}px`)
  root.setProperty('--vt-y', `${origin?.y ?? innerHeight / 2}px`)
  document.startViewTransition(apply)
}
