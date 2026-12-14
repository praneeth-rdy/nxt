# nxt: working notes for Claude

nxt is a front-end-only to-do and planning app (React, TypeScript, Vite, Tailwind, zustand, motion), live at https://nxt.praneeth-rdy.com. Data stays in the browser.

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
- Google Analytics 4 (`G-W2YS7LTNCZ`, property `nxt.praneeth-rdy.com`) loads in production builds only. Dev and e2e runs build with `GA_ID=` (empty). In-app privacy text must stay accurate: tasks never leave the browser, and page views are counted by Google Analytics.

## Checks before pushing

- `npm run typecheck`
- `npm test` (Vitest)
- `npm run test:e2e` (Playwright: builds, then previews on port 4317)

## Working style

- Use SSH for any repo you clone.
- When another Claude session is working in a sibling repo, don't rename it or touch its files; commit only your own changes there.
- Ask before changes that affect other sites on `praneeth-rdy.com`. Deploys of the user site (`praneeth-rdy.github.io`) have dropped the custom domain before; keep `static/CNAME` there.
