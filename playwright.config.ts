import { defineConfig, devices } from '@playwright/test'

// Runs against the production build served under the GitHub Pages base path.
// Uses the locally installed Chrome (no browser download); in CI run `npx playwright install chromium` and drop `channel`.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  use: { baseURL: 'http://127.0.0.1:4317/nxt/', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
  webServer: {
    command: 'BASE_PATH=/nxt/ npm run build && npx vite preview --port 4317 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:4317/nxt/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
