import { Command } from 'cmdk'
import { useNavigate } from 'react-router'
import { BrandIcon, type BrandIconName } from '@/components/brand/BrandIcon'
import { Kbd } from '@/components/ui/Kbd'
import { Sheet } from '@/components/ui/Sheet'
import { useData } from '@/store/data'
import { setTheme } from '@/lib/theme'
import { useSettings } from '@/store/settings'
import { useUI } from '@/store/ui'

const item =
  'flex h-12 cursor-pointer items-center gap-3 rounded-row px-3 text-[15px] data-[selected=true]:bg-surface-2 aria-disabled:opacity-40'
const group = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-muted [&_[cmdk-group-heading]]:uppercase'

export function CommandBar() {
  const open = useUI((s) => s.commandOpen)
  const setOpen = useUI((s) => s.setCommandOpen)
  const openQuickAdd = useUI((s) => s.openQuickAdd)
  const edit = useUI((s) => s.edit)
  const tasks = useData((s) => s.tasks)
  const lists = useData((s) => s.lists)
  const addList = useData((s) => s.addList)
  const theme = useSettings((s) => s.theme)
  const navigate = useNavigate()

  const run = (fn: () => void) => {
    setOpen(false)
    // let the sheet close before opening another
    setTimeout(fn, 60)
  }

  const views: { label: string; to: string; icon: BrandIconName; key: string }[] = [
    { label: 'next', to: '/', icon: 'next-card', key: '1' },
    { label: 'today', to: '/today', icon: 'today', key: '2' },
    { label: 'later', to: '/later', icon: 'later', key: '3' },
    { label: 'week', to: '/week', icon: 'calendar', key: '4' },
    { label: 'streak', to: '/streak', icon: 'streak', key: '5' },
    { label: 'habits', to: '/habits', icon: 'done', key: '6' },
    { label: 'settings', to: '/settings', icon: 'settings', key: ',' },
  ]

  return (
    <Sheet open={open} onOpenChange={setOpen} title="command bar" hideTitle position="top">
      <Command label="Command bar" className="flex min-h-0 flex-col" loop>
        <div className="flex items-center gap-3 border-b border-line px-5">
          <BrandIcon name="next" className="size-5 text-accent" />
          <Command.Input autoFocus placeholder="jump to, search, do…" className="h-16 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted" />
          <Kbd>esc</Kbd>
        </div>
        <Command.List className="max-h-[60dvh] overflow-y-auto p-2">
          <Command.Empty className="px-3 py-8 text-center text-sm text-muted">nothing matches that.</Command.Empty>

          <Command.Group heading="do" className={group}>
            <Command.Item className={item} onSelect={() => run(() => openQuickAdd())}>
              <BrandIcon name="quick-add" /> add a task <Kbd className="ml-auto">N</Kbd>
            </Command.Item>
            <Command.Item
              className={item}
              onSelect={() =>
                run(() => {
                  const id = addList('new list')
                  navigate(`/list/${id}?rename=1`)
                })
              }
            >
              <BrandIcon name="lists" /> new list
            </Command.Item>
            <Command.Item className={item} onSelect={() => run(() => setTheme(theme === 'dark' ? 'light' : 'dark'))}>
              <BrandIcon name="widget" /> switch to {theme === 'dark' ? 'light' : 'dark'} theme
            </Command.Item>
          </Command.Group>

          <Command.Group heading="go to" className={group}>
            {views.map((v) => (
              <Command.Item key={v.to} className={item} onSelect={() => run(() => navigate(v.to))}>
                <BrandIcon name={v.icon} /> {v.label}
                <Kbd className="ml-auto">{v.key}</Kbd>
              </Command.Item>
            ))}
            {lists.map((l) => (
              <Command.Item key={l.id} value={`list ${l.name}`} className={item} onSelect={() => run(() => navigate(`/list/${l.id}`))}>
                <span className="grid size-5 place-items-center">{l.emoji}</span> {l.name}
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group heading="tasks" className={group}>
            {tasks
              .filter((t) => !t.done)
              .slice(0, 50)
              .map((t) => (
                <Command.Item key={t.id} value={`task ${t.title} ${t.id}`} className={item} onSelect={() => run(() => edit(t.id))}>
                  <span className="size-5 shrink-0 rounded-check border-2 border-line-strong" />
                  <span className="truncate">{t.title}</span>
                </Command.Item>
              ))}
          </Command.Group>
        </Command.List>
      </Command>
    </Sheet>
  )
}
