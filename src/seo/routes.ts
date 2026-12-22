// One source of truth for page titles and descriptions.
// Used at build time (vite.config.ts writes a real HTML file per route, so deep links return 200
// with the right <title>) and at runtime (document.title follows navigation).
// Only the home page is meant for search results; the app screens hold personal, browser-local data.

export const SITE_NAME = 'nxt'
export const HOME_TITLE = 'nxt · just the next thing. a to-do app, one task at a time'
export const HOME_DESCRIPTION =
  'nxt is a free to-do and planning app that shows one task at a time. Swipe right for done, left for later. Quick add in plain language, a week planner and daily streaks. No account needed, works offline.'

export interface RouteMeta {
  /** Path relative to the base, without slashes. '' is home. */
  path: string
  title: string
  description: string
  index: boolean
}

export const ROUTES: RouteMeta[] = [
  { path: '', title: HOME_TITLE, description: HOME_DESCRIPTION, index: true },
  { path: 'today', title: 'today · nxt', description: 'Everything on your plate today, in the order you choose.', index: false },
  { path: 'later', title: 'later · nxt', description: 'Tasks you parked for tonight, tomorrow, the weekend or someday.', index: false },
  { path: 'week', title: 'week · nxt', description: 'Plan your week by dragging tasks between days.', index: false },
  { path: 'habits', title: 'habits · nxt', description: 'Your daily habits and how each month went.', index: false },
  { path: 'streak', title: 'streak · nxt', description: 'Your daily streak and the last 15 weeks of finished tasks and habit checks.', index: false },
  { path: 'lists', title: 'lists · nxt', description: 'Your lists, each with an emoji and a color.', index: false },
  { path: 'settings', title: 'settings · nxt', description: 'Theme, motion, haptics, and backups of your data.', index: false },
]

export function titleFor(pathname: string, listName?: string): string {
  const seg = pathname.replace(/^\/+|\/+$/g, '').split('/')
  if (seg[0] === 'list' && listName) return `${listName} · nxt`
  return ROUTES.find((r) => r.path === seg[0])?.title ?? HOME_TITLE
}
