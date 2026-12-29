import { expect, test } from '@playwright/test'

test('first run → add → done → undo → later → persists', async ({ page }) => {
  await page.goto('./')

  // onboarding
  await expect(page.getByRole('heading', { name: /just the\s*next thing\./ })).toBeVisible()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /let’s go|next/ }).last().click()
  await page.getByRole('button', { name: 'start empty' }).click()

  // empty state
  await expect(page.getByRole('heading', { name: 'all cleared.' })).toBeVisible()

  // quick add three tasks
  await page.getByRole('button', { name: /Add a task/ }).click()
  const input = page.getByRole('textbox', { name: 'New task' })
  for (const t of ['water the plants', 'gym #health !!', 'read 10 pages']) {
    await input.fill(t)
    await input.press('Enter')
  }
  await expect(page.getByText('added', { exact: false }).first()).toBeVisible()
  await input.press('Escape')

  // high priority goes first, title cleaned of tokens
  const card = page.getByRole('article', { name: /^Next:/ })
  await expect(card).toHaveAccessibleName('Next: gym')

  // done via button, then undo
  await page.getByRole('button', { name: /^done/ }).click()
  await expect(card).toHaveAccessibleName('Next: water the plants')
  await page.getByRole('button', { name: 'undo' }).click()
  await expect(card).toHaveAccessibleName('Next: gym')

  // later → tomorrow
  await page.getByRole('button', { name: /^later/ }).click()
  await page.getByRole('button', { name: /tomorrow/ }).click()
  await expect(card).toHaveAccessibleName('Next: water the plants')

  // persisted across reload
  await page.reload()
  await expect(page.getByRole('article', { name: 'Next: water the plants' })).toBeVisible()
  await page.goto('./later')
  await expect(page.getByText('gym')).toBeVisible()
})

test('deep link survives a reload under the base path', async ({ page }) => {
  await page.goto('./week')
  await page.getByRole('button', { name: 'skip' }).click()
  await expect(page.getByRole('heading', { name: 'week' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'week' })).toBeVisible()
})

test('habits: add with just a name, check, colour in the grid, rename with reset', async ({ page }) => {
  await page.goto('./habits')
  await page.getByRole('button', { name: 'skip' }).click()
  await expect(page.getByRole('heading', { name: 'no habits yet.' })).toBeVisible()

  // Simple path: a name is all it takes.
  await page.getByRole('button', { name: 'add a habit' }).click()
  await page.getByRole('textbox', { name: 'name' }).fill('read')
  await page.getByRole('button', { name: 'add habit' }).click()
  const read = page.getByRole('checkbox', { name: /^read: 0 of 1 today/ })
  await expect(read).toBeVisible()
  await read.click()
  await expect(page.getByRole('checkbox', { name: /^read: 1 of 1 today/ })).toBeChecked()

  // Advanced: 4 a day.
  await page.getByRole('button', { name: /^habit$/ }).click()
  await page.getByRole('textbox', { name: 'name' }).fill('water')
  await page.getByRole('button', { name: /more options/ }).click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'more (times a day)' }).click()
  await page.getByRole('button', { name: 'add habit' }).click()
  const water = page.getByRole('button', { name: /^water: \d of 4 today/ })
  await water.click()
  await water.click()
  await expect(page.getByRole('button', { name: /^water: 2 of 4 today/ })).toBeVisible()
  // Today's cell in the month grid reads partly done.
  await expect(page.getByRole('row', { name: /water/ }).getByRole('button', { name: /: 2 of 4, partly done$/ })).toBeVisible()

  // Dismiss for today from the ⋯ menu: missed right away; tapping the check brings it back.
  await page.getByRole('button', { name: 'more for read' }).click()
  await expect(page.getByRole('menuitem', { name: 'dismiss for today' })).toHaveCount(0) // already done
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'more for water' }).click()
  await page.getByRole('menuitem', { name: 'dismiss for today' }).click()
  await expect(page.getByRole('row', { name: /water/ }).getByRole('button', { name: /: 2 of 4, missed \(dismissed\)$/ })).toBeVisible()
  await page.getByRole('button', { name: 'water: dismissed for today. Tap to bring it back' }).click()
  await expect(page.getByRole('button', { name: /^water: 2 of 4 today/ })).toBeVisible()

  // Rename and reset history: today's count goes back to 0.
  await page.getByRole('button', { name: 'more for water' }).click()
  await page.getByRole('menuitem', { name: 'edit' }).click()
  await page.getByRole('textbox', { name: 'name' }).fill('drink water')
  await page.getByRole('button', { name: 'save' }).click()
  await page.getByRole('button', { name: 'Rename and reset history' }).click()
  await page.getByRole('button', { name: 'Reset history' }).click()
  await expect(page.getByRole('button', { name: /^drink water: 0 of 4 today/ })).toBeVisible()

  // Persisted.
  await page.reload()
  await expect(page.getByRole('checkbox', { name: /^read: 1 of 1 today/ })).toBeChecked()
})

test('many habits: only the content pane scrolls, never the window', async ({ page }) => {
  await page.goto('./habits')
  await page.getByRole('button', { name: 'skip' }).click()
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('nxt:data') ?? '{"state":{},"version":4}')
    const day = new Date().toISOString().slice(0, 10)
    raw.state.habits = Array.from({ length: 30 }, (_, i) => ({ id: `h${i}`, name: `habit ${i + 1}`, order: i, startDay: day, rules: [{ from: day, target: 1, offDays: [], offMin: 0 }], createdAt: i, updatedAt: i }))
    localStorage.setItem('nxt:data', JSON.stringify(raw))
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'habits' })).toBeVisible()
  // Let the screen's entrance spring settle: while it runs, its transform hides the problem.
  await page.waitForTimeout(1200)
  // Nothing positioned inside the pane (e.g. the grid's screen-reader caption) may stretch the page.
  const { scrollHeight, innerHeight } = await page.evaluate(() => ({ scrollHeight: document.scrollingElement!.scrollHeight, innerHeight: window.innerHeight }))
  expect(scrollHeight).toBeLessThanOrEqual(innerHeight)
})

test('weekly habit: on its day it leads the list, on other days it waits under coming up', async ({ page }) => {
  await page.goto('./habits')
  await page.getByRole('button', { name: 'skip' }).click()
  const today = new Date().getDay()
  const labels = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

  const add = async (name: string, weekday: number) => {
    await page.getByRole('button', { name: /^(add a habit|habit)$/ }).first().click()
    await page.getByRole('textbox', { name: 'name' }).fill(name)
    await page.getByRole('button', { name: /more options/ }).click()
    await page.getByRole('button', { name: 'weekly', exact: true }).click()
    // Starts on today's weekday; switch to the one we want.
    if (weekday !== today) {
      await page.getByRole('button', { name: labels[weekday], exact: true }).click()
      await page.getByRole('button', { name: labels[today], exact: true }).click()
    }
    await page.getByRole('button', { name: 'add habit' }).click()
  }

  await add('water plants', today)
  await add('deep clean', (today + 2) % 7)

  await expect(page.getByRole('checkbox', { name: /^water plants: 0 of 1 today/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^deep clean/ })).toHaveCount(0)
  await page.getByRole('button', { name: /coming up · 1/ }).click()
  const comingUp = page.locator('#coming-up')
  await expect(comingUp.getByText('deep clean')).toBeVisible()
  await expect(comingUp.getByText(`weekly · ${labels[(today + 2) % 7]}`)).toBeVisible()
})
