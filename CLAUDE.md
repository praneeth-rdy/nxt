# nxt: working notes for Claude

nxt is a front-end-only to-do and planning app (React, TypeScript, Vite, Tailwind, zustand, motion), live at https://nxt.praneeth-rdy.com. Data stays in the browser; signed-in people can optionally sync it across devices (see "Sync").

## Git and GitHub

- Never add Claude co-author lines (`Co-Authored-By: Claude …`) or any other Claude attribution to commits or PRs.
- Commit and push at logical checkpoints, with plain, descriptive messages.
- Push over SSH: the remote is `git@github.com:praneeth-rdy/nxt.git`.
- Use `gh` to change the repo's description, homepage URL and other metadata. Keep them in step with the live URL.

## Brand

- `brand/` holds the nxt brand kit and brand book, and it is the single source of truth. Follow it for colours, type, logo use and voice.
- `scripts/sync-brand.mjs` copies favicons, icons and the social card from `brand/` into `public/` before every dev run and build. Don't edit those copies in `public/`; only `public/CNAME` and `public/robots.txt` are committed there.
- The product idea is one task at a time: the Next card, swipe right for done and left for later. Lists and the week view support planning.
- Light (Oat) and dark (Night) themes follow the system setting.

## UX rules

- Aim for a modern, Gen Z, high-end feel, with purposeful motion.
- The logo-build splash plays in full, once, before the app shows. It must never overlap the "let's go" screen.
- Focus rings show for keyboard users only, not after mouse or touch clicks (`src/lib/inputModality.ts`).
- No view may render blank when switching tabs, including Next after Today.

## Hosting and deploys

- The app is served at the root of `nxt.praneeth-rdy.com`. Build for `/`. Set `BASE_PATH` only if it is ever hosted under a sub-path.
- Domain and crawler files live in the build input (`public/CNAME`, `public/robots.txt`), not in the deploy workflow.
- CI (`.github/workflows/build-export.yaml`) runs typecheck, unit tests and the build on every push to `main`. It then publishes `dist/` to the `build` branch, which GitHub Pages serves.
- Old `praneeth-rdy.com/nxt/...` links redirect to the subdomain automatically.
- Pages has no rewrites, so the build ships the app shell as `404.html`. Deep links like `/today` must survive a refresh.

## SEO and analytics

- Keep the title, description, canonical URL, Open Graph and Twitter tags, structured data, `sitemap.xml` and `robots.txt` correct for `https://nxt.praneeth-rdy.com/`.
- The sitemap is registered in Google Search Console under the praneeth.kolanu.iitkgp Google account (Domain property `praneeth-rdy.com`).
- Google Analytics 4 (`G-W2YS7LTNCZ`, property `nxt.praneeth-rdy.com`) loads in production builds only. Dev and e2e runs build with `GA_ID=` (empty). In-app privacy text must stay accurate: signed out, tasks never leave the browser; signed in to sync, they are also stored with the person's account (https://auth.praneeth-rdy.com/privacy); page views are counted by Google Analytics. Never imply sync or a cloud copy for signed-out use.

## Checks before pushing

- `npm run typecheck`
- `npm test` (Vitest)
- `npm run test:e2e` (Playwright: builds, then previews on port 4317). `e2e/sync.spec.ts` checks that signed-out visitors make no Supabase requests and, with Supabase mocked, that a signed-in session pushes, including edits made while opened offline.

## Working style

- Use SSH for any repo you clone.
- When another Claude session is working in a sibling repo, don't rename it or touch its files; commit only your own changes there.
- Ask before changes that affect other sites on `praneeth-rdy.com`. Deploys of the user site (`praneeth-rdy.github.io`) have dropped the custom domain before; keep `static/CNAME` there.

## Sync (added 2026-12-14)

Optional account sync through the shared praneeth-rdy Supabase project. The backend (tables, RLS, triggers) lives in the sibling `auth` repo (`docs/SYNC.md`, `docs/DATABASE.md`, `supabase/migrations/`); never change it from here.

- **Signed-out visitors make no network calls to Supabase and never load the client.** `src/sync/boot.ts` checks `document.cookie` for `sb-<project ref>-auth-token` (or chunked `.0`) and only then `import()`s `src/sync/engine.ts`. Keep `@supabase/*` imports out of every other file so it stays a separate lazy chunk (`engine-*.js`, also excluded from the PWA precache). The only signed-out UI is a quiet "Sign in to sync" row in settings.
- Offline: sync isn't needed offline. If a signed-in person opens nxt offline, the engine import fails (it isn't precached; keep it that way); `boot.ts` retries on `online`, focus and visibility, with a fresh `?retry=n` URL so a cached failed import is never reused. Signed-in people keep full offline use; the status reads "Offline · changes will sync when you're back online". On start the engine pushes everything whose `updatedAt` differs from what `nxt:sync` recorded as synced, so edits made while it wasn't loaded are pushed too. Edit times are strictly increasing per item (`after()` in `src/store/data.ts`), so a delete or edit in the same millisecond still counts as newer. After a deploy, a signed-in visitor still on an old cached copy asks for an engine file the server no longer has; online, `src/sync/staleBuild.ts` activates the new service worker and reloads once (a sessionStorage flag prevents loops, cleared when the engine starts) instead of showing "Offline".
- Env: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (`.env.local` for dev, see `.env.example`; repo secrets of the same names in CI). If either is missing the app builds and runs and the sync UI is hidden. Only the publishable key, never a secret key.
- Sign in links to `https://auth.praneeth-rdy.com/?return=<current URL>`, which sets the session cookie on `.praneeth-rdy.com` (on localhost the cookie isn't shared, so sign-in only works on the real domain). Sign out is `signOut({ scope: 'local' })`: it signs out of every praneeth-rdy app on the device; the UI says so. It stops sync and keeps local data.
- Files: `src/sync/config.ts` (env, cookie check, URLs), `status.ts` (zustand status for the UI), `boot.ts`, `engine.ts` (Supabase client, push/pull loop), `merge.ts` (pure merge logic, unit-tested in `tests/sync.test.ts`), `src/components/SyncSection.tsx` (settings UI).
- `sync_items` kinds for app `nxt`: `task` (id = task id, data = Task), `list` (id = list id, data = List), `done` (id = this browser's device id, data `{ log, imported }`, each `{ day: count }`; each device writes only its own row), `habit` (id = habit id, data = Habit), `habit_day` (id = `<habitId>:<YYYY-MM-DD>`, data `{ count, dismissed? }`; one row per habit per day so days merge separately). Settings (theme, haptics, reduce motion, onboarding) stay per device and never sync; the owner decided this.
- Data model (store schema v4; v1 → v2 → v3 → v4 migrations in `src/store/schema.ts` keep every existing field): every task and list has `updatedAt` (ms), which every store edit stamps; deletes add a tombstone (`tombstones['task:<id>']` = time) so they sync, and tombstones older than 90 days are pruned on load. `doneLogUpdatedAt`, `otherDoneLogs`, `importedDone` and `otherImportedDone` hold the streak data. Store writes that come from sync go through `applySync` so they aren't re-stamped. Any new store action that changes a task, list, habit or habit day must stamp `updatedAt` (use `stamp`/`after`) and bury deletions (use `bury`; habit days use `habit_day:<habitId>:<day>` keys).
- Engine: on start, read the session from the cookie, check `profiles.delete_after` (set → stop, "Your account is set to be deleted.") and register `app_states` with an insert-only upsert (`ignoreDuplicates`); a row with `deleted_at` → stop with the "Sync is off: nxt data was deleted…" note. First sync for an account on this device pushes everything, then pulls everything. After that: pull on load, on focus and every 3 minutes (`server_updated_at > lastPulled`, with a 10 s overlap), push local edits debounced by 2 s in batches of 200, retry with backoff and on `online`. A remote row applies only if its `updated_at` is newer than the local copy or tombstone; the server also ignores stale writes. `app_states.last_synced_at` is updated after syncs that changed something (and at most every 10 minutes otherwise). Bookkeeping (device id, last pull, what's in step) lives in `localStorage['nxt:sync']` and is reset on sign-out or when a different account signs in.
- "Delete all data" and import replace tasks and lists on every synced device (tombstones); this is intended. A backup's `doneLog` is the full total across devices. On import it goes into `importedDone` (synced as the `imported` part of this browser's `done` row) and this browser's own log starts empty.
- Streak counts (`allDone` / `useAllDone`): own counts of all devices add up; imported counts can't be told apart by device (the account may already hold the same days in the original device's row), so per day the total is the larger of the sum of all devices' own counts and, for each device with imports, its own counts plus its imported ones. A backed-up day is never counted twice (e.g. import into a fresh browser, then sign in) and a day only the backup has is never lost. The trade-off: when a backup-only day overlaps a day another unrelated device also counted, the larger count shows, not the sum.
- Known limits: last writer wins per whole item (no field merge). After "Delete all data", streak counts from other devices come back the next time those devices finish something.
- Copy: the product line is "No account needed". Sign-in is optional and only for sync; signed-out data stays in this browser. Nothing may imply an account is required.
- Versions: bump `package.json` (and the lock file) with every shipped change: minor for a new feature, patch for fixes and small additions. The settings footer shows it.
- Updates: new versions apply on the next reload (`skipWaiting`, `clientsClaim`, `cleanupOutdatedCaches` in `vite.config.ts`). A page that was already open may then fail to load one of its old lazy files; `src/lib/staleChunks.ts` reloads it once into the new version (online only, per-tab flag, owner decided 2026-12-17).

## Habits (added 2026-12-22)

- `/habits` (shortcut 6, in the sidebar and the 5-tab mobile bar): today's checklist, a month grid (habits × days) and a per-habit Mon–Sun calendar. Tapping any past day or today edits its count.
- Adding needs only a name (once a day, no exceptions, anytime). Times a day, exception weekdays with their own minimum, and time of day sit under "more options"; the owner wants the simple path to stay name-only.
- Colours (pure logic in `src/lib/habits.ts`, unit-tested in `tests/habits.test.ts`): normal day with target T: 0 missed, 1…T−1 partly, T+ done. Exception day with minimum M: M = 0 is a rest day (always done); otherwise 0 missed, 1…M−1 partly, M+ done. Today at 0 is neutral "not yet", never missed. Future days and days before `startDay` are blank. Done = Lime, partly = amber (`--partly`), missed = Tangerine. Grid cells are plain colour (no glyphs); each has an aria-label with the count.
- Rules change over time: editing times a day or exceptions adds a rule from today (`withRuleFrom`), so past days keep their colours. Renaming asks "just rename" or "rename and reset history"; reset clears every day (tombstones) and restarts from today. Remove has an undo toast.
- Time of day is per repetition (`slots`: one entry per check of the day, morning 5–12, afternoon 12–17, evening 17–5, or null = anytime; e.g. twice a day at morning and evening). A habit is placed by its next unchecked repetition: if that time is still ahead it goes under "later today". It only orders the list, never changes colours, isn't versioned, and there is no "due" wording or nudge on Next (the owner decided). Habits from 0.3.0 may carry a single `slot`, read as every repetition at that time.
- Frequency (part of the rules, so a change applies from today): daily (default; the only one with times a day, exception days and per-repetition time of day), weekly (`freq: 'weekly'`, `weekDays`, one check on each of those days) or monthly (`freq: 'monthly'`, `monthDay` 1–31; months without it use their last day). On days it isn't scheduled a habit has status `none` (faint cell, never missed, not editable) and sits in a collapsed "coming up" group with its next date (owner's choice); on its day it's in today's list, with weekly/monthly ones due today first.
- Each row has a "⋯" menu (edit, dismiss for today). Dismissing gives up on the habit for today (e.g. "no junk food" already broken): the day shows missed (Tangerine) right away instead of waiting for the day to end, and the row's check becomes a Tangerine box with a minus. Tapping that check, "bring back for today" or the toast's undo takes it back; checking one more also clears it. Stored as `dismissed: true` on the habit day; reaching the target still shows done.
- Every habit check counts as activity for the streak (`useActivity` = tasks done + habit checks). Backups carry `habits` and `habitDays`; `doneLog` stays tasks-only so nothing is counted twice.

