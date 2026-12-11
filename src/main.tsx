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

// Fade out the inline splash once the app has painted.
requestAnimationFrame(() => {
  const splash = document.getElementById('splash')
  if (!splash) return
  splash.classList.add('out')
  setTimeout(() => splash.remove(), 220)
})
