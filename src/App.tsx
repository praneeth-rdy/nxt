import { AnimatePresence, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Toaster } from 'sonner'
import { Celebration } from '@/components/Celebration'
import { LaterMenu } from '@/components/LaterMenu'
import { Shell } from '@/components/Shell'
import { TaskSheet } from '@/components/task/TaskSheet'
import { resolvesDark } from '@/lib/theme'
import { useSettings } from '@/store/settings'
import { useUI } from '@/store/ui'
import { Onboarding } from '@/views/Onboarding'

// Loaded on demand (quick add pulls in the date parser, the command bar pulls in cmdk),
// then prefetched while the browser is idle so opening them never waits on the network.
const loadQuickAdd = () => import('@/components/QuickAdd')
const loadCommandBar = () => import('@/components/CommandBar')
const QuickAdd = lazy(() => loadQuickAdd().then((m) => ({ default: m.QuickAdd })))
const CommandBar = lazy(() => loadCommandBar().then((m) => ({ default: m.CommandBar })))
const prefetch = [loadQuickAdd, loadCommandBar, () => import('@/views/TodayView'), () => import('@/views/LaterView'), () => import('@/views/WeekView')]

function useTheme() {
  const theme = useSettings((s) => s.theme)
  const reduceMotion = useSettings((s) => s.reduceMotion)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', resolvesDark(theme))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion)
  }, [reduceMotion])
  return reduceMotion
}

function useGlobalShortcuts() {
  const navigate = useNavigate()
  useEffect(() => {
    const routes: Record<string, string> = { '1': '/', '2': '/today', '3': '/later', '4': '/week', '5': '/streak', '6': '/habits', ',': '/settings' }
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ui.setCommandOpen(!ui.commandOpen)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!useSettings.getState().onboarded) return
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, [contenteditable]') || document.querySelector('[role="dialog"]')) return
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        const m = location.pathname.match(/\/list\/([^/]+)/)
        ui.openQuickAdd(m ? { listId: m[1] } : undefined)
      } else if (routes[e.key]) {
        navigate(routes[e.key])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])
}

export function App() {
  const reduceMotion = useTheme()
  const onboarded = useSettings((s) => s.onboarded)
  const quickAddOpen = useUI((s) => s.quickAdd.open)
  const commandOpen = useUI((s) => s.commandOpen)
  // Once opened, keep the lazy sheets mounted so their close animation can play.
  const [mounted, setMounted] = useState({ quickAdd: false, command: false })
  useEffect(() => {
    if ((quickAddOpen && !mounted.quickAdd) || (commandOpen && !mounted.command))
      setMounted((m) => ({ quickAdd: m.quickAdd || quickAddOpen, command: m.command || commandOpen }))
  }, [quickAddOpen, commandOpen, mounted])
  useGlobalShortcuts()

  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 1500))
    idle(() => prefetch.forEach((load) => load().catch(() => {})))
  }, [])

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
      <Shell />
      <Suspense>{(quickAddOpen || mounted.quickAdd) && <QuickAdd />}</Suspense>
      <TaskSheet />
      <LaterMenu />
      <Suspense>{(commandOpen || mounted.command) && <CommandBar />}</Suspense>
      <Celebration />
      <AnimatePresence>{!onboarded && <Onboarding />}</AnimatePresence>
      <Toaster
        position="bottom-center"
        offset={96}
        mobileOffset={{ bottom: 96 }}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: 'flex w-full items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-[15px] text-oat shadow-[0_16px_40px_-16px_rgb(21_19_26/0.6)] dark:bg-oat dark:text-ink md:w-[380px]',
            title: 'min-w-0 flex-1 font-medium leading-snug',
            // Never squeezed by a long message: the text wraps instead.
            actionButton: 'h-9 shrink-0 rounded-full bg-tangerine px-4 text-sm font-semibold whitespace-nowrap text-ink',
          },
        }}
      />
    </MotionConfig>
  )
}
