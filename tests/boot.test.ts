import { beforeEach, describe, expect, it, vi } from 'vitest'

// Opening nxt offline while signed in: the engine chunk (not precached) fails to import. Boot must retry on
// `online` and on focus, never reuse the rejected import, and start the engine once it loads.
describe('sync boot', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefghijklmnop.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test')
    document.cookie = 'sb-abcdefghijklmnop-auth-token=base64-x; path=/'
  })

  const flush = () => new Promise((r) => setTimeout(r, 0))

  it('retries a failed engine import when back online and on focus, then starts once', async () => {
    const { createBoot } = await import('../src/sync/boot')
    const { useSync } = await import('../src/sync/status')
    const start = vi.fn(async () => {})
    const offlineError = new TypeError('Failed to fetch dynamically imported module: https://nxt.example/assets/engine-abc.js')
    const load = vi.fn().mockRejectedValueOnce(offlineError)
    const loadUrl = vi.fn().mockRejectedValueOnce(offlineError).mockResolvedValue({ start })
    const boot = createBoot(load, loadUrl)

    await boot()
    expect(load).toHaveBeenCalledTimes(1)
    expect(start).not.toHaveBeenCalled()
    expect(useSync.getState().phase).toBe('offline')

    // Still offline: the retry fails too, with a fresh URL rather than the cached rejected import.
    dispatchEvent(new Event('online'))
    await flush()
    expect(loadUrl).toHaveBeenLastCalledWith('https://nxt.example/assets/engine-abc.js?retry=1')
    expect(start).not.toHaveBeenCalled()

    // Back online: focus loads it and starts the engine.
    dispatchEvent(new Event('focus'))
    await flush()
    expect(loadUrl).toHaveBeenLastCalledWith('https://nxt.example/assets/engine-abc.js?retry=2')
    expect(start).toHaveBeenCalledTimes(1)

    // Listeners are gone once started.
    dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(start).toHaveBeenCalledTimes(1)
    expect(load).toHaveBeenCalledTimes(1)
    expect(loadUrl).toHaveBeenCalledTimes(2)
  })

  it('does nothing without the auth cookie', async () => {
    document.cookie = 'sb-abcdefghijklmnop-auth-token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
    const { createBoot } = await import('../src/sync/boot')
    const load = vi.fn()
    await createBoot(load)()
    expect(load).not.toHaveBeenCalled()
  })
})
