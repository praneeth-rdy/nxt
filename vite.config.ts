import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import svgr from 'vite-plugin-svgr'
import { VitePWA } from 'vite-plugin-pwa'
import { copyFileSync, readFileSync } from 'node:fs'
import { themeableBrandSvg } from './src/lib/brandSvg'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// GitHub Pages serves the app from /<repo>/ — CI sets BASE_PATH from the repo name.
const BASE = process.env.BASE_PATH ?? '/nxt/'
// Absolute URL of the deployed site, for Open Graph tags (social previews need absolute image URLs).
const SITE_URL = (process.env.SITE_URL ?? 'https://praneeth-rdy.com').replace(/\/$/, '') + BASE

const siteUrl = (): Plugin => ({
  name: 'site-url',
  transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', SITE_URL),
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

// GitHub Pages has no rewrites: it serves 404.html for unknown paths, so ship the app shell
// as 404.html too and deep links like /nxt/week survive a refresh.
const pagesSpaFallback = (): Plugin => {
  let outDir = 'dist'
  return {
    name: 'pages-spa-fallback',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir)
    },
    closeBundle() {
      copyFileSync(resolve(outDir, 'index.html'), resolve(outDir, '404.html'))
    },
  }
}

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
    siteUrl(),
    brandSplash(),
    pagesSpaFallback(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'],
      workbox: { navigateFallback: 'index.html', globPatterns: ['**/*.{js,css,html,svg,woff2,png}'] },
      manifest: {
        name: 'nxt',
        short_name: 'nxt',
        description: 'just the next thing. a to-do app that shows one task at a time.',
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
