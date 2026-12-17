// Starts sync only for people who signed in on auth.praneeth-rdy.com. Signed-out visitors make no request
// to Supabase and never download the client: the engine chunk is imported only when the auth cookie exists.
// The chunk isn't precached, so opening nxt offline makes the import fail: it is retried when the network comes
// back or the tab regains focus. Sync isn't needed offline; local edits are pushed once the engine starts.
import { hasAuthCookie, SYNC_AVAILABLE } from './config'
import { useSync } from './status'
import { clearStaleBuildFlag, recoverFromStaleBuild } from './staleBuild'

type Engine = { start: () => Promise<void> }

/** A failed dynamic import may be cached by the browser for that URL; retry the same chunk with a fresh query. */
function retryUrl(error: unknown, attempt: number): string | undefined {
  const url = String((error as Error)?.message ?? error).match(/https?:\/\/\S+?\.js/)?.[0]
  return url ? `${url}?retry=${attempt}` : undefined
}

export function createBoot(
  load: () => Promise<Engine>,
  loadUrl: (url: string) => Promise<Engine> = (u) => import(/* @vite-ignore */ u),
  recover: () => Promise<boolean> = recoverFromStaleBuild,
) {
  let state: 'idle' | 'loading' | 'started' = 'idle'
  let attempt = 0
  let lastError: unknown

  const retry = () => {
    if (document.visibilityState === 'hidden') return
    void boot()
  }
  const listen = (on: boolean) => {
    const method = on ? addEventListener : removeEventListener
    method('online', retry)
    method('focus', retry)
    ;(on ? document.addEventListener : document.removeEventListener).call(document, 'visibilitychange', retry)
  }

  async function boot(): Promise<void> {
    if (state !== 'idle' || !SYNC_AVAILABLE || !hasAuthCookie()) return
    state = 'loading'
    if (useSync.getState().phase === 'signed-out') useSync.setState({ phase: 'starting' })
    let engine: Engine
    try {
      const fresh = attempt > 0 ? retryUrl(lastError, attempt) : undefined
      engine = fresh ? await loadUrl(fresh) : await load()
    } catch (e) {
      // Online, it's usually an old cached copy of nxt whose engine file a deploy replaced: reload into
      // the new version. Offline, keep working locally. Never keep the rejected promise: the next
      // online/focus event imports again.
      if (attempt === 0) lastError = e
      attempt++
      state = 'idle'
      if (navigator.onLine && (await recover())) return
      useSync.setState({ phase: navigator.onLine ? 'retrying' : 'offline' })
      listen(true)
      return
    }
    state = 'started'
    clearStaleBuildFlag()
    listen(false)
    await engine.start()
  }

  return boot
}

export const startSync = createBoot(() => import('./engine'))
