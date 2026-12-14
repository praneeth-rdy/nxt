// What the settings screen shows about sync. Lives in the main bundle; the engine fills it in.
import { create } from 'zustand'

export type SyncPhase =
  | 'signed-out'
  | 'starting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'retrying'
  /** The person deleted nxt's data on their account page. */
  | 'app-deleted'
  /** The account is scheduled for deletion. */
  | 'account-deleting'

interface SyncStatus {
  phase: SyncPhase
  email?: string
  signOut?: () => Promise<void>
}

export const useSync = create<SyncStatus>()(() => ({ phase: 'signed-out' }))
