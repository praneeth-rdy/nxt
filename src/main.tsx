import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { App } from './App'
import { NextView } from '@/views/NextView'
import { TodayView } from '@/views/TodayView'
import { LaterView } from '@/views/LaterView'
import { ListView } from '@/views/ListView'
import { ListsView } from '@/views/ListsView'
import './styles/globals.css'

const router = createBrowserRouter(
  [
    {
      element: <App />,
      children: [
        { index: true, element: <NextView /> },
        { path: 'today', element: <TodayView /> },
        { path: 'later', element: <LaterView /> },
        { path: 'week', lazy: async () => ({ Component: (await import('@/views/WeekView')).WeekView }) },
        { path: 'streak', lazy: async () => ({ Component: (await import('@/views/StreakView')).StreakView }) },
        { path: 'lists', element: <ListsView /> },
        { path: 'list/:id', element: <ListView /> },
        { path: 'settings', lazy: async () => ({ Component: (await import('@/views/SettingsView')).SettingsView }) },
        { path: '*', element: <NextView /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)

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
  setTimeout(() => {
    splash.classList.add('out')
    setTimeout(() => splash.remove(), 260)
  }, Math.max(0, minimum - elapsed))
})
