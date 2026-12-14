// Starts sync only for people who signed in on auth.praneeth-rdy.com. Signed-out visitors make no request
// to Supabase and never download the client: the engine chunk is imported only when the auth cookie exists.
import { hasAuthCookie, SYNC_AVAILABLE } from './config'
import { useSync } from './status'

let started = false

export function startSync() {
  if (started || !SYNC_AVAILABLE || !hasAuthCookie()) return
  started = true
  useSync.setState({ phase: 'starting' })
  import('./engine')
    .then((m) => m.start())
    .catch(() => {
      // Usually offline on first load (the chunk isn't precached): try again once the network is back.
      started = false
      useSync.setState({ phase: 'offline' })
      addEventListener('online', startSync, { once: true })
    })
}
