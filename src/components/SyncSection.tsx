import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/lib/cn'
import { ACCOUNT_URL, signInUrl, SYNC_AVAILABLE } from '@/sync/config'
import { useSync, type SyncPhase } from '@/sync/status'

const linkButton =
  'inline-flex h-9 shrink-0 items-center rounded-full bg-surface-2 px-3.5 text-sm font-semibold whitespace-nowrap text-fg transition-[transform,background-color] duration-100 ease-out select-none hover:bg-line-strong active:scale-[0.96]'

const statusText: Partial<Record<SyncPhase, string>> = {
  starting: 'Connecting',
  syncing: 'Syncing',
  synced: 'Synced',
  offline: "Offline · changes will sync when you're back online",
  retrying: 'Not synced yet, retrying',
  'app-deleted': 'Sync is off',
  'account-deleting': 'Sync is off',
}

const dot: Partial<Record<SyncPhase, string>> = { synced: 'bg-lime', syncing: 'bg-tangerine', starting: 'bg-tangerine' }

/** Account sync in settings. Hidden when the build has no Supabase settings. Plain copy, like the rest of settings. */
export function SyncSection() {
  const { phase, email, signOut } = useSync()
  const [confirm, setConfirm] = useState(false)
  if (!SYNC_AVAILABLE) return null

  if (phase === 'signed-out') {
    return (
      <Row title="Sync" body="Optional. Sign in to keep your tasks in step across devices. No account needed to use nxt.">
        <a className={linkButton} href={signInUrl()}>
          Sign in to sync
        </a>
      </Row>
    )
  }

  return (
    <>
      <div className="rounded-card bg-surface p-4 pl-5 ring-1 ring-line">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{email ?? 'Signed in'}</p>
            <p className="flex items-center gap-2 text-sm text-muted" role="status" aria-live="polite">
              <span className={cn('size-2 shrink-0 rounded-full bg-line-strong', dot[phase])} aria-hidden />
              {statusText[phase]}
            </p>
          </div>
          {signOut && (
            <Button size="sm" onClick={() => setConfirm(true)}>
              Sign out
            </Button>
          )}
        </div>
        {phase === 'app-deleted' && (
          <p className="mt-3 text-sm text-muted">
            Sync is off: nxt data was deleted from your account. You can restore it from your{' '}
            <a className="underline underline-offset-2" href={ACCOUNT_URL}>
              account page
            </a>{' '}
            for 30 days.
          </p>
        )}
        {phase === 'account-deleting' && (
          <p className="mt-3 text-sm text-muted">
            Your account is set to be deleted.{' '}
            <a className="underline underline-offset-2" href={ACCOUNT_URL}>
              Manage your account
            </a>
          </p>
        )}
        <a className="mt-3 inline-block text-sm text-muted underline underline-offset-2 hover:text-fg" href={ACCOUNT_URL}>
          Manage account and data
        </a>
      </div>

      <Sheet
        open={confirm}
        onOpenChange={setConfirm}
        title="Sign out?"
        description="This stops sync and signs you out of all praneeth-rdy apps on this device. Your tasks stay in this browser."
      >
        <div className="flex justify-end gap-2 p-6">
          <Button variant="soft" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              setConfirm(false)
              try {
                await signOut?.()
                toast('Signed out. Your tasks are still here.')
              } catch {
                toast('Could not sign out. Try again when you are online.')
              }
            }}
          >
            Sign out
          </Button>
        </div>
      </Sheet>
    </>
  )
}

function Row({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-card bg-surface p-4 pl-5 ring-1 ring-line">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{body}</p>
      </div>
      {children}
    </div>
  )
}
