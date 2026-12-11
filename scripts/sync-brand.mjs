// Copies the public-facing brand files (favicons, PWA icons, social card) from brand/ into public/.
// brand/ stays the single source of truth; public/ copies are regenerated on every dev/build.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const files = [
  ['brand/favicon/favicon.svg', 'favicon.svg'],
  ['brand/favicon/favicon.ico', 'favicon.ico'],
  ['brand/favicon/apple-touch-icon.png', 'apple-touch-icon.png'],
  ['brand/favicon/icon-192.png', 'icon-192.png'],
  ['brand/favicon/icon-512.png', 'icon-512.png'],
  ['brand/favicon/icon-appstore-1024.png', 'icon-maskable-1024.png'],
  ['brand/social/nxt-og-1200x630.png', 'og.png'],
]
mkdirSync(resolve(root, 'public'), { recursive: true })
for (const [from, to] of files) copyFileSync(resolve(root, from), resolve(root, 'public', to))
console.log(`synced ${files.length} brand files into public/`)
