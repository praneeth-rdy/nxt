// Sync settings that the main bundle may read. Nothing here imports Supabase: the client lives in
// engine.ts, which is loaded only when the auth cookie is present (see CLAUDE.md, "Sync").
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_PUBLISHABLE_KEY: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''

/** Without the env vars the build still works and the sync UI stays hidden. */
export const SYNC_AVAILABLE = !!SUPABASE_URL && !!SUPABASE_PUBLISHABLE_KEY

export const AUTH_SITE = 'https://auth.praneeth-rdy.com'
export const ACCOUNT_URL = `${AUTH_SITE}/account`
export const PRIVACY_URL = `${AUTH_SITE}/privacy`
export const signInUrl = () => `${AUTH_SITE}/?return=${encodeURIComponent(location.href)}`

/** The session cookie is shared by every *.praneeth-rdy.com app; elsewhere (localhost) it stays on the host. */
export const cookieDomain = (): string | undefined => (/(^|\.)praneeth-rdy\.com$/.test(location.hostname) ? '.praneeth-rdy.com' : undefined)

/** supabase-js stores the session as `sb-<project ref>-auth-token`, split into `.0`, `.1`… when large. */
export function authCookieName(url: string = SUPABASE_URL): string {
  try {
    return `sb-${new URL(url).hostname.split('.')[0]}-auth-token`
  } catch {
    return ''
  }
}

export function hasAuthCookie(cookies: string = document.cookie, url: string = SUPABASE_URL): boolean {
  const name = authCookieName(url)
  if (!name) return false
  return cookies.split(/;\s*/).some((c) => c.startsWith(`${name}=`) || c.startsWith(`${name}.0=`))
}
