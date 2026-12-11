import { useSettings } from '@/store/settings'

/** Light haptic on done, per the brand's motion rules. No-op where vibration isn't supported. */
export function tapHaptic(pattern: number | number[] = 10) {
  if (!useSettings.getState().haptics) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported */
  }
}
