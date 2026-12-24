import { AnimatePresence, motion } from 'motion/react'
import { NavLink, Outlet, useLocation, useNavigate, useNavigation } from 'react-router'
import { BrandIcon, type BrandIconName } from '@/components/brand/BrandIcon'
import { Lockup } from '@/components/brand/Logo'
import { StreakBadge } from '@/components/StreakBadge'
import { Kbd } from '@/components/ui/Kbd'
import { listDot } from '@/components/ui/Chip'
import { cn } from '@/lib/cn'
import { titleFor } from '@/seo/routes'
import { useEffect } from 'react'
import { useData } from '@/store/data'
import { laterCount, nextQueue, todayTasks } from '@/store/selectors'
import { useUI } from '@/store/ui'

type NavItem = { to: string; label: string; icon: BrandIconName; count?: number; end?: boolean }

export function Shell() {
  const tasks = useData((s) => s.tasks)
  const lists = useData((s) => s.lists)
  const addList = useData((s) => s.addList)
  const openQuickAdd = useUI((s) => s.openQuickAdd)
  const setCommandOpen = useUI((s) => s.setCommandOpen)
  const quickAddOpen = useUI((s) => s.quickAdd.open)
  const navigation = useNavigation()
  const location = useLocation()
  const navigate = useNavigate()

  const nav: NavItem[] = [
    { to: '/', label: 'next', icon: 'next-card', end: true, count: nextQueue(tasks).length },
    { to: '/today', label: 'today', icon: 'today', count: todayTasks(tasks).length },
    { to: '/later', label: 'later', icon: 'later', count: laterCount(tasks) },
    { to: '/week', label: 'week', icon: 'calendar' },
    { to: '/streak', label: 'streak', icon: 'streak' },
    { to: '/habits', label: 'habits', icon: 'done' },
  ]
  const mobileNav: NavItem[] = [nav[0], nav[1], nav[5], nav[3], { to: '/lists', label: 'lists', icon: 'lists' }]

  // Keep the tab title in step with the screen (the static per-route HTML sets it for first loads).
  const listName = location.pathname.startsWith('/list/') ? lists.find((l) => l.id === location.pathname.split('/')[2])?.name : undefined
  useEffect(() => {
    document.title = titleFor(location.pathname, listName)
  }, [location.pathname, listName])

  const listDefaults = location.pathname.startsWith('/list/') ? { listId: location.pathname.split('/')[2] } : undefined

  return (
    <div className="flex h-full">
      {/* desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col gap-1 border-r border-line px-3 py-5 md:flex">
        <div className="flex items-center justify-between px-2 pb-5">
          <NavLink to="/" aria-label="nxt home">
            <Lockup className="h-7" />
          </NavLink>
          <StreakBadge />
        </div>

        <button
          onClick={() => setCommandOpen(true)}
          className="mb-3 flex h-10 items-center gap-2 rounded-full bg-surface px-3 text-sm text-muted ring-1 ring-line hover:ring-line-strong"
        >
          <BrandIcon name="next" className="size-4" /> jump to…
          <span className="ml-auto flex gap-1">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>

        {nav.map((n) => (
          <SideLink key={n.to} {...n} />
        ))}

        <div className="mt-6 flex items-center justify-between px-3 pb-1">
          <span className="font-mono text-[11px] tracking-wider text-muted uppercase">lists</span>
          <button
            className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
            aria-label="New list"
            onClick={() => navigate(`/list/${addList('new list')}?rename=1`)}
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M12 6v12M6 12h12" />
            </svg>
          </button>
        </div>
        <div className="-mr-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
          {lists.map((l) => (
            <NavLink
              key={l.id}
              to={`/list/${l.id}`}
              className={({ isActive }) =>
                cn('flex h-10 items-center gap-2.5 rounded-full px-3 text-[15px] transition-colors', isActive ? 'bg-surface font-semibold ring-1 ring-line' : 'text-fg/80 hover:bg-surface-2')
              }
            >
              <span className={cn('size-2.5 rounded-full', listDot[l.color])} />
              <span className="truncate">{l.name}</span>
              <span className="ml-auto font-mono text-xs text-muted">{tasks.filter((t) => t.listId === l.id && !t.done).length || ''}</span>
            </NavLink>
          ))}
        </div>

        <SideLink to="/settings" label="settings" icon="settings" />
      </aside>

      {/* main */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between px-5 pt-[max(env(safe-area-inset-top),16px)] pb-2 md:hidden">
          <NavLink to="/" aria-label="nxt home">
            <Lockup className="h-6" />
          </NavLink>
          <div className="flex items-center gap-2">
            <StreakBadge />
            <NavLink to="/settings" aria-label="Settings" className="grid size-10 place-items-center rounded-full bg-surface ring-1 ring-line">
              <BrandIcon name="settings" className="size-5" />
            </NavLink>
          </div>
        </header>

        {/* route loading bar (lazy screens) */}
        <AnimatePresence>
          {navigation.state === 'loading' && (
            <motion.div
              className="fixed inset-x-0 top-0 z-40 h-1 origin-left bg-tangerine md:left-64"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 0.8, transition: { duration: 1.2, ease: [0.2, 0.8, 0.3, 1] } }}
              exit={{ scaleX: 1, opacity: 0, transition: { duration: 0.2 } }}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        <main className="relative min-h-0 flex-1 overflow-y-auto pb-32 md:pb-10">
          {/* Each screen springs in on its own, with no exit to wait on, and it never starts invisible: if animation
              frames are paused (e.g. the tab was hidden mid-transition), the screen still shows, just 10px low. */}
          <motion.div
            key={location.pathname.split('/').slice(0, 3).join('/')}
            initial={{ y: 10 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.32, ease: [0.3, 1.3, 0.6, 1] }}
            className="h-full"
          >
            <Outlet />
          </motion.div>
        </main>

        {/* quick add FAB */}
        <motion.button
          onClick={() => openQuickAdd(listDefaults)}
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          whileHover={{ scale: 1.06, rotate: 4 }}
          whileTap={{ scale: 0.9 }}
          transition={{ duration: 0.32, ease: [0.3, 1.3, 0.6, 1] }}
          className="fixed right-5 bottom-[calc(env(safe-area-inset-bottom)+88px)] z-30 grid size-16 place-items-center rounded-[22px] bg-tangerine text-ink md:right-8 md:bottom-8"
          aria-label="Add a task (N)"
        >
          <motion.svg
            viewBox="0 0 24 24"
            className="size-7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.75"
            strokeLinecap="round"
            aria-hidden="true"
            animate={{ rotate: quickAddOpen ? 45 : 0 }}
            transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}
          >
            <path d="M12 5v14M5 12h14" />
          </motion.svg>
          <span className="absolute -top-2 -left-2 hidden md:block">
            <Kbd className="bg-bg">N</Kbd>
          </span>
        </motion.button>

        {/* mobile tab bar */}
        <nav className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),12px)] z-20 flex h-16 items-stretch rounded-[24px] bg-surface/90 p-1.5 ring-1 ring-line backdrop-blur-xl md:hidden">
          {mobileNav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) => cn('relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] text-[11px] font-semibold', isActive ? 'text-fg' : 'text-muted')}
            >
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="tab-pill" className="absolute inset-0 -z-10 rounded-[18px] bg-surface-2" transition={{ duration: 0.32, ease: [0.3, 1.3, 0.6, 1] }} />}
                  <BrandIcon name={n.icon} className="size-5" />
                  {n.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}

function SideLink({ to, label, icon, count, end }: NavItem) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => cn('relative flex h-11 items-center gap-3 rounded-full px-3 text-[15px] transition-colors', isActive ? 'font-semibold' : 'text-fg/80 hover:bg-surface-2')}
    >
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="side-pill" className="absolute inset-0 -z-10 rounded-full bg-surface ring-1 ring-line" transition={{ duration: 0.32, ease: [0.3, 1.3, 0.6, 1] }} />}
          <BrandIcon name={icon} />
          {label}
          {!!count && <span className="ml-auto font-mono text-xs text-muted">{count}</span>}
        </>
      )}
    </NavLink>
  )
}

