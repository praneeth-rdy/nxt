// The sync engine: loaded lazily by boot.ts, and only when the auth cookie exists, so Supabase stays out of
// the main bundle and signed-out visitors never talk to it. Local storage stays what the UI reads; this copies
// changes up (debounced, batched, retried) and down (on load, on focus, every few minutes). See CLAUDE.md, "Sync".
import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { nanoid } from 'nanoid'
import { resolvesDark } from '@/lib/theme'
import { useData } from '@/store/data'
import { useSettings } from '@/store/settings'
import { cookieDomain, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'
import { APP, applyRows, itemKey, localItems, pendingItems, type RemoteRow, type SettingsSnapshot, type SyncItem } from './merge'
import { useSync, type SyncPhase } from './status'

const META_KEY = 'nxt:sync'
const PUSH_DEBOUNCE_MS = 2_000
const PULL_EVERY_MS = 3 * 60_000
const FOCUS_THROTTLE_MS = 15_000
const BATCH = 200
const PAGE = 1000
/** Pulls overlap the last one a little, so a write that committed late is never missed. Re-applying is a no-op. */
const PULL_OVERLAP_MS = 10_000
const MARK_EVERY_MS = 10 * 60_000

interface Meta {
  /** This browser's id, for its own `done` item. Kept across sign-outs. */
  deviceId: string
  /** Account the bookkeeping below belongs to. */
  userId?: string
  /** Newest `server_updated_at` pulled, as the server wrote it. */
  lastPulled?: string
  /** Item key → edit time last pushed or pulled. */
  synced: Record<string, number>
}

function readMeta(): Meta {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY) ?? '{}') as Partial<Meta>
    return { deviceId: m.deviceId || nanoid(12), userId: m.userId, lastPulled: m.lastPulled, synced: m.synced ?? {} }
  } catch {
    return { deviceId: nanoid(12), synced: {} }
  }
}
const writeMeta = (m: Meta) => localStorage.setItem(META_KEY, JSON.stringify(m))

class StopSync extends Error {
  constructor(public phase: SyncPhase) {
    super(phase)
  }
}

const isRlsError = (e: { code?: string; message?: string } | null) => !!e && (e.code === '42501' || /row-level security/i.test(e.message ?? ''))

let client: SupabaseClient | undefined
let started = false

export async function start() {
  if (started) return
  started = true
  client = createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: { domain: cookieDomain(), path: '/', sameSite: 'lax', secure: location.protocol === 'https:' },
  })
  const sb = client
  const meta = readMeta()
  writeMeta(meta)

  const set = (phase: SyncPhase) => useSync.setState({ phase })
  const cleanups: (() => void)[] = []
  let userId = ''
  let stopped = false
  let accountOk = false
  let lastMarked = 0
  let lastPullAt = 0
  let running: Promise<void> | undefined
  let again = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let retryDelay = 30_000

  const stop = (phase: SyncPhase) => {
    stopped = true
    cleanups.splice(0).forEach((f) => f())
    clearTimeout(retryTimer)
    set(phase)
  }

  const signOut = async () => {
    // scope 'local' ends the session on this device, which every praneeth-rdy app shares.
    await sb.auth.signOut({ scope: 'local' })
    const m = readMeta()
    writeMeta({ deviceId: m.deviceId, synced: {} })
    stop('signed-out')
    useSync.setState({ email: undefined, signOut: undefined })
    started = false
  }

  // getSession reads the shared cookie (and refreshes the token if it expired).
  const { data, error } = await sb.auth.getSession()
  const session = data.session
  if (!session) {
    if (error && !navigator.onLine) {
      set('offline')
      started = false
      addEventListener('online', () => void start(), { once: true })
    } else {
      set('signed-out')
      started = false
    }
    return
  }
  userId = session.user.id
  useSync.setState({ email: session.user.email, signOut })

  const { data: sub } = sb.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && !stopped) {
      stop('signed-out')
      useSync.setState({ email: undefined, signOut: undefined })
      started = false
    }
  })
  cleanups.push(() => sub.subscription.unsubscribe())

  if (meta.userId !== userId) {
    // A different account (or the first time): start the bookkeeping over, so the next sync is a full merge.
    meta.userId = userId
    meta.lastPulled = undefined
    meta.synced = {}
    writeMeta(meta)
  }

  /** Stops with a note when the account is being deleted or nxt's data was deleted from it. */
  async function checkAccount() {
    const profile = await sb.from('profiles').select('delete_after').eq('id', userId).maybeSingle()
    if (profile.error) throw profile.error
    if (profile.data?.delete_after) throw new StopSync('account-deleting')
    // Insert-only: the column grants don't allow a plain upsert.
    const reg = await sb.from('app_states').upsert({ app: APP }, { onConflict: 'user_id,app', ignoreDuplicates: true })
    if (reg.error && !isRlsError(reg.error)) throw reg.error
    const state = await sb.from('app_states').select('deleted_at').eq('app', APP).maybeSingle()
    if (state.error) throw state.error
    if (!state.data || state.data.deleted_at) throw new StopSync('app-deleted')
    accountOk = true
  }

  const settingsSnapshot = (): SettingsSnapshot => {
    const s = useSettings.getState()
    return { theme: s.theme, haptics: s.haptics, reduceMotion: s.reduceMotion, updatedAt: s.updatedAt }
  }

  async function push(): Promise<number> {
    const pending = pendingItems(localItems(useData.getState(), settingsSnapshot(), meta.deviceId), meta.synced)
    for (let i = 0; i < pending.length; i += BATCH) {
      const batch: SyncItem[] = pending.slice(i, i + BATCH)
      const rows = batch.map((it) => ({ user_id: userId, app: APP, kind: it.kind, id: it.id, data: it.data, deleted: it.deleted, updated_at: it.updated_at }))
      const { error } = await sb.from('sync_items').upsert(rows, { onConflict: 'user_id,app,kind,id' })
      if (error) {
        if (isRlsError(error)) await checkAccount()
        throw error
      }
      for (const it of batch) meta.synced[itemKey(it.kind, it.id)] = it.updated_at
      writeMeta(meta)
    }
    return pending.length
  }

  async function pull(): Promise<number> {
    const since = meta.lastPulled ? new Date(Date.parse(meta.lastPulled) - PULL_OVERLAP_MS).toISOString() : undefined
    let count = 0
    for (let from = 0; ; from += PAGE) {
      let q = sb.from('sync_items').select('kind,id,data,deleted,updated_at,server_updated_at').eq('app', APP)
      if (since) q = q.gt('server_updated_at', since)
      const { data: rows, error } = await q.order('server_updated_at').order('kind').order('id').range(from, from + PAGE - 1)
      if (error) throw error
      const list = (rows ?? []) as RemoteRow[]
      if (list.length) {
        const result = applyRows(useData.getState(), settingsSnapshot(), list, meta.deviceId)
        // Record what is in step before writing the store, so the store change doesn't push it straight back.
        Object.assign(meta.synced, result.synced)
        for (const r of list) if (!meta.lastPulled || Date.parse(r.server_updated_at) > Date.parse(meta.lastPulled)) meta.lastPulled = r.server_updated_at
        writeMeta(meta)
        if (result.data) useData.getState().applySync(result.data)
        if (result.settings) {
          useSettings.setState(result.settings)
          document.documentElement.classList.toggle('dark', resolvesDark(useSettings.getState().theme))
        }
        count += list.length
      }
      if (list.length < PAGE) break
    }
    // First pull of an empty account: remember that it happened.
    if (!meta.lastPulled) {
      meta.lastPulled = new Date(0).toISOString()
      writeMeta(meta)
    }
    lastPullAt = Date.now()
    return count
  }

  async function cycle(withPull: boolean) {
    if (!navigator.onLine) return set('offline')
    set('syncing')
    const first = !meta.lastPulled
    let changed = 0
    if (!accountOk) await checkAccount()
    if (first) {
      // First sync on this device: send everything here, then take everything there. Newer edit wins per item.
      changed += await push()
      changed += await pull()
    } else {
      if (withPull) changed += await pull()
      changed += await push()
    }
    if (changed > 0 || Date.now() - lastMarked > MARK_EVERY_MS) {
      await sb.from('app_states').update({ last_synced_at: new Date().toISOString() }).eq('app', APP)
      lastMarked = Date.now()
    }
    retryDelay = 30_000
    set(pendingItems(localItems(useData.getState(), settingsSnapshot(), meta.deviceId), meta.synced).length ? 'syncing' : 'synced')
  }

  /** Runs one sync at a time; a request during a run queues one more. */
  function run(withPull: boolean): Promise<void> {
    if (stopped) return Promise.resolve()
    if (running) {
      again = true
      return running
    }
    running = cycle(withPull)
      .catch((e: unknown) => {
        if (e instanceof StopSync) return stop(e.phase)
        set(navigator.onLine ? 'retrying' : 'offline')
        clearTimeout(retryTimer)
        retryTimer = setTimeout(() => void run(true), retryDelay)
        retryDelay = Math.min(retryDelay * 2, 5 * 60_000)
      })
      .finally(() => {
        running = undefined
        if (again && !stopped) {
          again = false
          void run(false)
        }
      })
    return running
  }

  // Local edits: push shortly after they settle.
  let pushTimer: ReturnType<typeof setTimeout> | undefined
  const schedulePush = () => {
    clearTimeout(pushTimer)
    if (!stopped && useSync.getState().phase === 'synced') set('syncing')
    pushTimer = setTimeout(() => void run(false), PUSH_DEBOUNCE_MS)
  }
  cleanups.push(useData.subscribe(schedulePush), useSettings.subscribe(schedulePush), () => clearTimeout(pushTimer))

  const onFocus = () => {
    if (document.visibilityState === 'visible' && Date.now() - lastPullAt > FOCUS_THROTTLE_MS) void run(true)
  }
  const onOnline = () => void run(true)
  const onOffline = () => set('offline')
  const timer = setInterval(() => void run(true), PULL_EVERY_MS)
  addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onFocus)
  addEventListener('online', onOnline)
  addEventListener('offline', onOffline)
  cleanups.push(() => {
    clearInterval(timer)
    removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onFocus)
    removeEventListener('online', onOnline)
    removeEventListener('offline', onOffline)
  })

  // Each run checks the account until that succeeds once, then syncs.
  await run(true)
}
