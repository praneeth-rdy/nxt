import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { App } from './App'
import { NextView } from '@/views/NextView'
import { startSync } from '@/sync/boot'
import { reloadOnStaleChunks } from '@/lib/staleChunks'
import './styles/globals.css'

const router = createBrowserRouter(
  [
    {
      element: <App />,
      children: [
        { index: true, element: <NextView /> },
        { path: 'today', lazy: async () => ({ Component: (await import('@/views/TodayView')).TodayView }) },
        { path: 'later', lazy: async () => ({ Component: (await import('@/views/LaterView')).LaterView }) },
        { path: 'week', lazy: async () => ({ Component: (await import('@/views/WeekView')).WeekView }) },
        { path: 'habits', lazy: async () => ({ Component: (await import('@/views/HabitsView')).HabitsView }) },
        { path: 'streak', lazy: async () => ({ Component: (await import('@/views/StreakView')).StreakView }) },
        { path: 'lists', lazy: async () => ({ Component: (await import('@/views/ListsView')).ListsView }) },
        { path: 'list/:id', lazy: async () => ({ Component: (await import('@/views/ListView')).ListView }) },
        { path: 'settings', lazy: async () => ({ Component: (await import('@/views/SettingsView')).SettingsView }) },
        { path: '*', element: <NextView /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
)

reloadOnStaleChunks()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)

// Optional account sync: does nothing (and makes no request) unless the person signed in on auth.praneeth-rdy.com.
startSync()

// Let the splash animation finish (the logo build lands at ~1.4s and holds a beat; the intro takes ~0.5s), then fade it out.
declare global {
  interface Window {
    __splashStart?: number
  }
}
requestAnimationFrame(() => {
  const splash = document.getElementById('splash')
  if (!splash) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const minimum = reduced ? 0 : document.documentElement.dataset.splash === 'build' ? 1700 : 560
  const elapsed = performance.now() - (window.__splashStart ?? 0)
  const minTime = new Promise((done) => setTimeout(done, Math.max(0, minimum - elapsed)))
  minTime.then(() => {
    splash.classList.add('out')
    setTimeout(() => splash.remove(), 260)
  })
})
