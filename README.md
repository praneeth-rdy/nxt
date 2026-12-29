<p align="center">
  <img src="brand/social/nxt-og-1200x630.png" alt="nxt: just the next thing." width="720" />
</p>

<p align="center">
  <b>just the next thing.</b><br />
  a to-do and planning app that shows you one task at a time.<br />
  <a href="https://nxt.praneeth-rdy.com/">nxt.praneeth-rdy.com</a>
</p>

---

nxt turns your to-do list into one big card: the next thing. Swipe right and it's done. Swipe left and it's saved for later. No wall of tasks and no guilt. It runs entirely in your browser. No account needed: your data stays in this browser. If you want your tasks on more than one device, you can optionally sign in to sync.

## Features

- **The Next card.** One task, big and clear. Swipe right (or press `→`) for done and the chevron bends into a check. Swipe left (or `←`) for later. Every done comes with an undo.
- **Quick add that reads like a text.** Type `gym tmrw 7am #health !` and nxt picks out the day, time, list and priority, highlighting each part as you type.
- **Today.** Your day as a list. Drag to reorder, swipe rows, and see what you finished in a "done today" section.
- **Later.** Parked tasks grouped as tonight, tomorrow, this week, further out and someday. One tap brings a task back to today.
- **Lists.** Your own lists, each with an emoji and a brand color.
- **Week planner.** Seven day columns. Drag tasks between days, or drop them into "not scheduled".
- **Habits.** Add a habit with just a name, or make it weekly (on chosen weekdays) or monthly (on a date; the last day in shorter months), or set how many times a day, exception days with a lower minimum (or a rest day) and a time of day. Tap to check, long-press to take one back. A month grid shows done, partly done and missed days, and any past day can be corrected.
- **Streak.** Count the days in a row you finished something, see a 15-week activity grid, and keep your best run. The streak stays alive until the day is actually over.
- **⌘K command bar.** Jump to any view, list or task, or run an action.
- **Light and dark themes** follow your system by default. Reduced motion is respected everywhere.
- **Installable PWA** that works offline. Your data stays in `localStorage`, and you can export or import it as JSON.
- **Optional sync.** No account needed. If you want, sign in from settings (via [auth.praneeth-rdy.com](https://auth.praneeth-rdy.com)) to keep tasks, lists, habits and your streak in step across devices. Settings like theme stay per device. Signed out, your data stays in this browser and nothing is sent anywhere.

### Keyboard

| Key | Action |
| --- | --- |
| `N` | Add a task |
| `⌘K` / `Ctrl K` | Command bar |
| `→` or `D` | Done (Next card) |
| `←` or `L` | Later (Next card) |
| `E` | Edit (Next card) |
| `1`–`6`, `,` | Next, today, later, week, streak, habits, settings |

## Stack

Vite, React 19, TypeScript, Tailwind CSS v4, Motion (swipes, springs, the chevron-to-check morph), dnd-kit (reordering and week planning), Zustand with persistence, chrono-node (plain-language dates), date-fns, Radix primitives, cmdk, sonner and vite-plugin-pwa.

```
brand/            brand book, logos, icons, animations, tokens (source of truth)
scripts/          sync-brand.mjs copies favicons and the OG card into public/
src/lib/          quick-add parser, dates, streak, voice copy, actions
src/store/        persisted data store, schema and migrations, selectors, UI state
src/sync/         optional account sync: cookie check, lazy Supabase engine, pure merge logic
src/components/   brand pieces, task row and sheet, quick add, command bar, shell
src/views/        next, today, later, lists, week, streak, settings, onboarding
tests/            unit tests (Vitest)
e2e/              smoke tests (Playwright)
```

## Develop

Requires Node 24.

```sh
npm install
cp .env.example .env.local   # optional: Supabase URL and publishable key for sync; without them sync is hidden
npm run dev          # http://localhost:5173/
npm run typecheck
npm test             # unit tests
npm run test:e2e     # builds, serves it, runs desktop and mobile smoke tests
npm run build        # output in dist/
```

The Playwright config uses your installed Chrome (`channel: 'chrome'`). To use Playwright's own browser instead, run `npx playwright install chromium` and remove `channel`.

## Deploy

`.github/workflows/build-export.yaml` runs on every push to `main`. It typechecks, runs the unit tests, builds, and publishes `dist/` to the **`build`** branch using [static-build-export-action](https://github.com/praneeth-rdy/static-build-export-action). Point any static host at that branch:

1. **GitHub Pages:** in Settings → Pages, choose **Deploy from a branch**, branch `build`, folder `/ (root)`.
2. Pushes made with the default `GITHUB_TOKEN` don't trigger a Pages build. To have Pages redeploy after every export, add a `TOKEN` repository secret: a fine-grained PAT with *Contents: read & write* on this repo. The workflow uses it when it's present.

The app is served at the root of https://nxt.praneeth-rdy.com: `public/CNAME` sets the domain and `public/robots.txt` points crawlers at the sitemap. Old `praneeth-rdy.com/nxt/` links redirect there. URLs are plain paths (`/week`), with no `#`. Pages has no rewrite rules, so the build also ships the app shell as `404.html`, and deep links survive a refresh. To host it elsewhere, set `SITE_URL` (Open Graph tags need absolute URLs), `BASE_PATH` if it lives under a path, and change `public/CNAME`.

The build reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (repo secrets in CI) for optional sync. Without them it still builds, and the sync UI is hidden.

Production builds include Google Analytics 4 (`G-W2YS7LTNCZ`) for page views. Tasks never leave the browser unless you sign in to sync. Set `GA_ID=` (empty) to build without it, or `GA_ID=G-…` to use your own property; dev builds and e2e runs don't load it.

## Brand

`brand/` is a copy of the nxt brand kit, and its files are used as-is: `brand/tokens/nxt-tokens.css` feeds the Tailwind theme, icons and logos are imported straight from `brand/`, and favicons and the social card are copied into `public/` on every dev and build run. The short version of the rules: Tangerine means next, Lime means done, Lilac means later, and text on those colors is always Ink. Headlines use Unbounded, UI text DM Sans, and counts DM Mono. All copy lives in `src/lib/copy.ts`.

"NXT" is used by other companies. Run a trademark search before shipping this under the name.

## License

[MIT](LICENSE)
