import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

// Optional sync. These runs use the Supabase settings from .env.local when present; without them sync is hidden.
const hasSync = !!process.env.VITE_SUPABASE_URL || existsSync('.env.local')

const v1Data = {
  state: {
    version: 1,
    tasks: [{ id: 'oldtask001', title: 'from before sync', priority: 0, day: '2020-01-01', done: false, order: 1, createdAt: 1000 }],
    lists: [],
    doneLog: { '2020-01-01': 1 },
  },
  version: 1,
}

test('signed out: no Supabase requests, old data intact, a quiet sign-in entry', async ({ page }) => {
  const calls: string[] = []
  page.on('request', (r) => {
    if (/supabase\.co|\/engine-[^/]*\.js/.test(r.url())) calls.push(r.url())
  })
  await page.addInitScript((data) => {
    if (!localStorage.getItem('nxt:data')) localStorage.setItem('nxt:data', JSON.stringify(data))
    localStorage.setItem('nxt:settings', JSON.stringify({ state: { onboarded: true }, version: 0 }))
  }, v1Data)

  await page.goto('./')
  await expect(page.getByRole('article', { name: 'Next: from before sync' })).toBeVisible()
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('nxt:data')!))
  expect(stored.version).toBe(3)
  expect(stored.state.tasks[0]).toMatchObject({ id: 'oldtask001', title: 'from before sync', updatedAt: 1000 })

  await page.goto('./settings')
  await expect(page.getByRole('heading', { name: 'settings' })).toBeVisible()
  if (hasSync) {
    const link = page.getByRole('link', { name: 'Sign in to sync' })
    await expect(link).toBeVisible()
    expect(await link.getAttribute('href')).toMatch(/^https:\/\/auth\.praneeth-rdy\.com\/\?return=http%3A%2F%2F127\.0\.0\.1/)
  }
  await page.waitForTimeout(500)
  expect(calls).toEqual([])
})

const sessionUser = { id: '00000000-0000-4000-8000-000000000001', email: 'sync-test@example.com', aud: 'authenticated', role: 'authenticated' }

/** Adds a fake (unexpired) session cookie, as auth.praneeth-rdy.com would. */
async function signIn(context: BrowserContext) {
  const env = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : ''
  const url = process.env.VITE_SUPABASE_URL ?? env.match(/^VITE_SUPABASE_URL=(.*)$/m)![1].trim()
  const ref = new URL(url).hostname.split('.')[0]
  const session = {
    access_token: 'test-token',
    refresh_token: 'test-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: sessionUser,
  }
  await context.addCookies([
    { name: `sb-${ref}-auth-token`, value: `base64-${Buffer.from(JSON.stringify(session)).toString('base64url')}`, domain: '127.0.0.1', path: '/' },
  ])
}

/** Fakes the Supabase REST API; returns the rows pushed to sync_items. */
async function mockSupabase(page: Page) {
  const pushed: { kind: string; id: string; user_id: string; data: { title?: string } }[] = []
  await page.route(/supabase\.co/, async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.pathname.endsWith('/profiles')) return json({ delete_after: null })
    if (u.pathname.endsWith('/app_states')) return req.method() === 'GET' ? json({ deleted_at: null }) : route.fulfill({ status: 201, body: '' })
    if (u.pathname.endsWith('/sync_items')) {
      if (req.method() === 'POST') {
        pushed.push(...(req.postDataJSON() as typeof pushed))
        return route.fulfill({ status: 201, body: '' })
      }
      return json([])
    }
    return json({})
  })
  return pushed
}

const onboarded = () => localStorage.setItem('nxt:settings', JSON.stringify({ state: { onboarded: true }, version: 0 }))

test('signed in: loads the engine, shows the account and pushes local tasks', async ({ page, context }) => {
  test.skip(!hasSync, 'no Supabase settings in this build')
  await signIn(context)
  const pushed = await mockSupabase(page)
  await page.addInitScript(onboarded)
  await page.goto('./settings')
  await expect(page.getByText('sync-test@example.com')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Synced' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Manage account and data' })).toHaveAttribute('href', 'https://auth.praneeth-rdy.com/account')

  // A new task is pushed (debounced), with the user id from the session.
  await page.getByRole('button', { name: /Add a task/ }).click()
  const input = page.getByRole('textbox', { name: 'New task' })
  await input.fill('synced task')
  await input.press('Enter')
  await expect.poll(() => pushed.filter((r) => r.kind === 'task').length, { timeout: 10_000 }).toBe(1)
  expect(pushed[0].user_id).toBe(sessionUser.id)
})

test('signed in but opened offline: engine loads when back online and pushes offline edits', async ({ page, context }) => {
  test.skip(!hasSync, 'no Supabase settings in this build')
  await page.addInitScript(onboarded)
  // First visit online and signed out, so the service worker precaches the app (not the engine).
  await page.goto('./')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

  await signIn(context)
  const pushed = await mockSupabase(page)
  const engineLoads: string[] = []
  page.on('requestfinished', (r) => {
    if (/\/engine-[^/]*\.js/.test(r.url())) engineLoads.push(r.url())
  })
  await context.setOffline(true)
  await page.goto('./settings')
  await expect(page.getByText("Offline · changes will sync when you're back online")).toBeVisible()

  // Edit while offline, with no engine loaded.
  await page.getByRole('button', { name: /Add a task/ }).click()
  const input = page.getByRole('textbox', { name: 'New task' })
  await input.fill('made offline')
  await input.press('Enter')
  await input.press('Escape')
  expect(engineLoads).toEqual([])

  await context.setOffline(false)
  await expect(page.getByText('sync-test@example.com')).toBeVisible({ timeout: 10_000 })
  await expect.poll(() => pushed.filter((r) => r.kind === 'task').map((r) => r.data.title), { timeout: 10_000 }).toEqual(['made offline'])
  expect(engineLoads.length).toBeGreaterThan(0)
})
