// Prepares a brand animation SVG (brand/animation/*.svg) for inline use:
// Ink-filled letterforms follow the current text color so the logo works on dark surfaces too.
// Shared by the index.html splash (vite.config.ts) and the in-app <LogoBuild />.
export function themeableBrandSvg(raw: string, className = ''): string {
  return raw
    .replace(/<title>[^<]*<\/title>/, '')
    .replace(/ role="img"/, ' aria-hidden="true" focusable="false"')
    .replace(/ aria-label="[^"]*"/, '')
    .replace(/<svg /, `<svg class="${className}" `)
    .replace(/(class="ncl"[^>]*?)fill="#15131A"/g, '$1fill="currentColor"')
}
