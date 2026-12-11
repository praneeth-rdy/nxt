import raw from '@brand/animation/nxt-logo-build.svg?raw'
import { themeableBrandSvg } from '@/lib/brandSvg'
import { cn } from '@/lib/cn'

const markup = themeableBrandSvg(raw, 'h-auto w-full overflow-visible')

/** brand/animation/nxt-logo-build.svg, inlined so the wordmark follows the theme. Remount (change `key`) to replay. */
export function LogoBuild({ className }: { className?: string }) {
  return <span className={cn('block', className)} role="img" aria-label="nxt" dangerouslySetInnerHTML={{ __html: markup }} />
}
