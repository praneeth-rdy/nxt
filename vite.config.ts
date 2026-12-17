import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import svgr from 'vite-plugin-svgr'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync, writeFileSync } from 'node:fs'
import { themeableBrandSvg } from './src/lib/brandSvg.ts'
import { HOME_DESCRIPTION, HOME_TITLE, ROUTES } from './src/seo/routes.ts'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// Served from the root of its own subdomain (public/CNAME). Set BASE_PATH to host it under a path instead.
const BASE = process.env.BASE_PATH ?? '/'
// Absolute URL of the deployed site, for Open Graph tags (social previews need absolute image URLs).
const SITE_URL = (process.env.SITE_URL ?? 'https://nxt.praneeth-rdy.com').replace(/\/$/, '') + BASE

const escapeAttr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// Structured data for search engines: nxt as a free web app.
const jsonLd = () =>
  `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'nxt',
    url: SITE_URL,
    description: HOME_DESCRIPTION,
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'Any (web browser)',
    browserRequirements: 'Requires JavaScript',
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    image: `${SITE_URL}og.png`,
    license: 'https://opensource.org/licenses/MIT',
    author: { '@type': 'Person', name: 'praneeth-rdy', url: 'https://github.com/praneeth-rdy' },
    sameAs: ['https://github.com/praneeth-rdy/nxt'],
    featureList: [
      'One task at a time on the Next card',
      'Swipe right for done, left for later',
      'Plain-language quick add',
      'Week planner with drag and drop',
      'Daily streaks',
      'Works offline, no account needed',
    ],
  })}</script>`

// Fills the SEO placeholders in index.html (home page values) and absolute URLs.
const seo = (): Plugin => ({
  name: 'seo',
  transformIndexHtml: (html) =>
    html
      .replaceAll('%SEO_TITLE%', escapeAttr(HOME_TITLE))
      .replaceAll('%SEO_DESCRIPTION%', escapeAttr(HOME_DESCRIPTION))
      .replaceAll('%SEO_ROBOTS%', 'index, follow, max-image-preview:large')
      .replaceAll('%SEO_URL%', SITE_URL)
      .replaceAll('%SITE_URL%', SITE_URL)
      .replace('<!--nxt:jsonld-->', jsonLd()),
})

// Inlines the brand's logo animations into index.html so the splash plays before any JS loads.
// The full logo build plays on the first load of a session; later loads get the short icon intro.
const brandSplash = (): Plugin => ({
  name: 'brand-splash',
  transformIndexHtml(html) {
    const read = (f: string) => readFileSync(resolve(import.meta.dirname, 'brand/animation', f), 'utf8')
    const markup = themeableBrandSvg(read('nxt-logo-build.svg'), 'build') + themeableBrandSvg(read('nxt-logo-intro.svg'), 'intro')
    return html.replace('<!--nxt:splash-->', markup)
  },
})

// GitHub Pages has no rewrites: unknown paths get 404.html with a 404 status. So:
// - each app screen gets its own <path>.html (Pages serves /today from today.html with a 200),
//   with its own title and description, marked noindex because the screens hold personal data;
// - 404.html is the app shell for anything else (e.g. /list/:id), so refreshes still work;
// - sitemap.xml lists the one page meant for search results.
const pagesStaticRoutes = (): Plugin => {
  let outDir = 'dist'
  return {
    name: 'pages-static-routes',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    closeBundle() {
      const index = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      const swap = (html: string, title: string, description: string, url: string, robots: string) =>
        html
          .replace(/<title>[^<]*<\/title>/, `<title>${escapeAttr(title)}</title>`)
          .replace(/(<meta name="description" content=")[^"]*/, `$1${escapeAttr(description)}`)
          .replace(/(<meta property="og:description" content=")[^"]*/, `$1${escapeAttr(description)}`)
          .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${escapeAttr(description)}`)
          .replace(/(<meta property="og:title" content=")[^"]*/, `$1${escapeAttr(title)}`)
          .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${escapeAttr(title)}`)
          .replace(/(<meta name="robots" content=")[^"]*/, `$1${robots}`)
          .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
          .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
          .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '')
      for (const r of ROUTES.filter((x) => x.path)) {
        writeFileSync(resolve(outDir, `${r.path}.html`), swap(index, r.title, r.description, `${SITE_URL}${r.path}`, 'noindex, follow'))
      }
      writeFileSync(resolve(outDir, '404.html'), swap(index, 'nxt', HOME_DESCRIPTION, SITE_URL, 'noindex, follow'))
      const today = new Date().toISOString().slice(0, 10)
      const urls = ROUTES.filter((r) => r.index).map((r) => `  <url><loc>${SITE_URL}${r.path}</loc><lastmod>${today}</lastmod></url>`)
      writeFileSync(
        resolve(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      )
    },
  }
}

// Google Analytics 4 (property nxt.praneeth-rdy.com), production builds only so local dev isn't counted.
// Override with GA_ID=G-XXXX at build time, or set GA_ID= (empty) to build without it.
const GA_ID = process.env.GA_ID ?? 'G-W2YS7LTNCZ'
const googleAnalytics = (): Plugin => ({
  name: 'google-analytics',
  apply: 'build',
  transformIndexHtml() {
    if (!/^G-[A-Z0-9]+$/.test(GA_ID)) return []
    return [
      { tag: 'script', injectTo: 'head', attrs: { async: true, src: `https://www.googletagmanager.com/gtag/js?id=${GA_ID}` } },
      {
        tag: 'script',
        injectTo: 'head',
        children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA_ID}');`,
      },
    ]
  },
})

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.1.0') },
  resolve: {
    alias: {
      '@brand': resolve(import.meta.dirname, 'brand'),
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    svgr(),
    seo(),
    googleAnalytics(),
    brandSplash(),
    pagesStaticRoutes(),
    VitePWA({
      registerType: 'autoUpdate',
      // Register the service worker with a deferred script so it never blocks first paint.
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'],
      workbox: {
        navigateFallback: 'index.html',
        globPatterns: ['**/*.{js,css,html,svg,woff2,png}'],
        // The sync engine (Supabase client) is fetched only by signed-in people, so it isn't precached for everyone.
        globIgnores: ['**/engine-*.js'],
        // New versions apply on the next reload: the new worker takes over as soon as it's installed
        // instead of waiting for every tab to close. src/main.tsx reloads once if an open old page
        // then can't load one of its own files.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
      manifest: {
        id: BASE,
        name: 'nxt · just the next thing.',
        short_name: 'nxt',
        description: HOME_DESCRIPTION,
        start_url: BASE,
        scope: BASE,
        lang: 'en',
        dir: 'ltr',
        categories: ['productivity', 'lifestyle', 'utilities'],
        orientation: 'any',
        theme_color: '#FF5A1F',
        background_color: '#F3EFE8',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'maskable' },
          { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
