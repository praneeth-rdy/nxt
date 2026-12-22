import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { Kbd } from '@/components/ui/Kbd'
import { Lockup } from '@/components/brand/Logo'
import { SyncSection } from '@/components/SyncSection'
import { cn } from '@/lib/cn'
import { setTheme } from '@/lib/theme'
import { exportSnapshot, parseSnapshot, useData } from '@/store/data'
import { useSettings, type ThemePref } from '@/store/settings'
import { PRIVACY_URL, SYNC_AVAILABLE } from '@/sync/config'
import { useSync } from '@/sync/status'

// Settings deal with data, so the copy is plain: no slang here.
export function SettingsView() {
  const s = useSettings()
  const importData = useData((st) => st.importData)
  const resetAll = useData((st) => st.resetAll)
  const file = useRef<HTMLInputElement>(null)
  const signedIn = useSync((st) => st.phase !== 'signed-out')
  const [confirm, setConfirm] = useState<null | 'reset' | { kind: 'import'; data: ReturnType<typeof parseSnapshot> }>(null)

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(exportSnapshot(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `nxt-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const data = parseSnapshot(JSON.parse(await f.text()))
      setConfirm({ kind: 'import', data })
    } catch (e) {
      toast(e instanceof Error && e.message.startsWith('This file') ? e.message : 'That file could not be read as an nxt backup.')
    } finally {
      if (file.current) file.current.value = ''
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-2 md:pt-10">
      <PageHeader title="settings" />

      <div className="grid gap-3">
        <Row title="Theme" body="Follow your device, or pick one.">
          <div className="flex rounded-full bg-surface-2 p-1" role="radiogroup" aria-label="Theme">
            {(['system', 'light', 'dark'] as ThemePref[]).map((t) => (
              <button
                key={t}
                role="radio"
                aria-checked={s.theme === t}
                onClick={(e) => setTheme(t, { x: e.clientX, y: e.clientY })}
                className={cn('h-9 rounded-full px-3.5 text-sm font-medium capitalize transition-colors', s.theme === t ? 'bg-surface text-fg shadow-sm ring-1 ring-line' : 'text-muted')}
              >
                {t}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Haptics" body="A light tap when you finish a task, on devices that support it.">
          <Toggle checked={s.haptics} onChange={(v) => s.set({ haptics: v })} label="Haptics" />
        </Row>
        <Row title="Reduce motion" body="Turns off swipes, springs and pops. Your device setting is always respected.">
          <Toggle checked={s.reduceMotion} onChange={(v) => s.set({ reduceMotion: v })} label="Reduce motion" />
        </Row>

        <h2 className="pt-6 pb-1 font-mono text-[11px] tracking-wider text-muted uppercase">your data</h2>
        <p className="-mt-1 pb-1 text-sm text-muted">
          {SYNC_AVAILABLE ? (
            <>
              No account needed. Signed out, your tasks, lists, habits and streak stay in this browser and are never sent anywhere. If you choose to sign in to sync, they are also stored with your account (
              <a className="underline underline-offset-2" href={PRIVACY_URL}>
                privacy
              </a>
              ). The site counts visits with Google Analytics, which never sees your tasks or habits.
            </>
          ) : (
            'Your tasks, lists, habits and streak are stored in this browser only and are never sent anywhere. The site counts visits with Google Analytics, which never sees your tasks or habits. Export a backup to move your data to another device.'
          )}
        </p>
        <SyncSection />
        <Row title="Export" body="Download all tasks, lists, habits and streak history as JSON.">
          <Button size="sm" onClick={exportJson}>
            Export
          </Button>
        </Row>
        <Row title="Import" body="Replace everything here with a backup file.">
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button size="sm" onClick={() => file.current?.click()}>
            Import
          </Button>
        </Row>
        <Row title="Delete all data" body="Removes every task, list, habit and your streak from this browser.">
          <Button size="sm" variant="danger" onClick={() => setConfirm('reset')}>
            Delete
          </Button>
        </Row>
        <Row title="Intro" body="See the welcome screens again.">
          <Button size="sm" onClick={() => s.set({ onboarded: false })}>
            Replay
          </Button>
        </Row>

        <h2 className="pt-6 pb-1 font-mono text-[11px] tracking-wider text-muted uppercase">shortcuts</h2>
        <div className="grid grid-cols-1 gap-x-8 gap-y-2 rounded-card bg-surface p-5 text-sm ring-1 ring-line sm:grid-cols-2">
          {[
            ['N', 'add a task'],
            ['⌘ K', 'jump to anything'],
            ['→ / D', 'done (next card)'],
            ['← / L', 'later (next card)'],
            ['E', 'edit (next card)'],
            ['1 – 6', 'switch views'],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <span className="text-muted">{v}</span>
              <span className="flex gap-1">
                {k.split(' ').map((x, i) => (x === '/' || x === '–' ? <span key={i} className="text-muted">{x}</span> : <Kbd key={i}>{x}</Kbd>))}
              </span>
            </div>
          ))}
        </div>

        <footer className="flex flex-col items-start gap-2 pt-10 pb-4">
          <Lockup className="h-6 opacity-80" />
          <p className="font-mono text-xs text-muted">just the next thing. · v{__APP_VERSION__}</p>
        </footer>
      </div>

      <Sheet
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === 'reset' ? 'Delete all data?' : 'Replace your data?'}
        description={
          confirm === 'reset'
            ? signedIn
              ? 'This removes every task, list, habit and your streak history from this browser and from your synced devices. It cannot be undone.'
              : 'This removes every task, list, habit and your streak history from this browser. It cannot be undone.'
            : confirm && typeof confirm === 'object'
              ? `This replaces what's here with ${confirm.data.tasks.length} tasks, ${confirm.data.lists.length} lists and ${confirm.data.habits?.length ?? 0} habits from the file. It cannot be undone.`
              : undefined
        }
      >
        <div className="flex justify-end gap-2 p-6">
          <Button variant="soft" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              if (confirm === 'reset') {
                resetAll()
                toast('All data deleted.')
              } else if (confirm && typeof confirm === 'object') {
                importData(confirm.data)
                toast('Backup imported.')
              }
              setConfirm(null)
            }}
          >
            {confirm === 'reset' ? 'Delete everything' : 'Replace'}
          </Button>
        </div>
      </Sheet>
    </div>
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

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-8 w-14 shrink-0 rounded-full transition-colors duration-100', checked ? 'bg-tangerine' : 'bg-line-strong')}
    >
      <span
        className={cn('absolute top-1 left-1 size-6 rounded-full bg-ink transition-transform duration-[240ms] ease-pop dark:bg-oat', checked ? 'translate-x-6' : 'translate-x-0', !checked && 'bg-white dark:bg-mist-dark')}
      />
    </button>
  )
}
