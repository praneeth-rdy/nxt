import { expect, test } from '@playwright/test'

// Crawlers get real pages: 200s, per-screen titles, noindex on personal screens, a sitemap and structured data.
test.describe('seo', () => {
  test.skip(({ isMobile }) => isMobile, 'same HTML on every device')

  test('home is indexable with structured data and static content', async ({ request }) => {
    const res = await request.get('./')
    expect(res.status()).toBe(200)
    const html = await res.text()
    expect(html).toContain('<title>nxt · just the next thing. a to-do app, one task at a time</title>')
    expect(html).toMatch(/<meta name="robots" content="index, follow/)
    expect(html).toContain('<link rel="canonical" href="https://nxt.praneeth-rdy.com/"')
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1])
    expect(ld).toMatchObject({ '@type': 'WebApplication', name: 'nxt', offers: { price: '0' } })
    // content for crawlers that don't run JavaScript
    expect(html).toContain('nxt is a free to-do and planning app that shows you one task at a time')
  })

  for (const [path, title] of [['today', 'today · nxt'], ['week', 'week · nxt'], ['settings', 'settings · nxt']]) {
    test(`/${path} is a real page, not indexed`, async ({ request }) => {
      const res = await request.get(`./${path}`)
      expect(res.status()).toBe(200)
      const html = await res.text()
      expect(html).toContain(`<title>${title}</title>`)
      expect(html).toContain('<meta name="robots" content="noindex, follow"')
      expect(html).not.toContain('application/ld+json')
    })
  }

  test('sitemap lists the home page', async ({ request }) => {
    const res = await request.get('./sitemap.xml')
    expect(res.status()).toBe(200)
    expect(await res.text()).toContain('<loc>https://nxt.praneeth-rdy.com/</loc>')
  })

  test('ships the Pages domain and robots.txt', async ({ request }) => {
    expect((await (await request.get('./CNAME')).text()).trim()).toBe('nxt.praneeth-rdy.com')
    expect(await (await request.get('./robots.txt')).text()).toContain('Sitemap: https://nxt.praneeth-rdy.com/sitemap.xml')
  })

  test('tab title follows navigation', async ({ page }) => {
    await page.goto('./week')
    await page.getByRole('button', { name: 'skip' }).click()
    await expect(page).toHaveTitle('week · nxt')
    await page.locator('aside a[href="/today"]').click()
    await expect(page).toHaveTitle('today · nxt')
  })
})
