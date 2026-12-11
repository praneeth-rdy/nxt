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
