import raw from '@brand/animation/nxt-logo-build.svg?raw'
import { themeableBrandSvg } from '@/lib/brandSvg'
import { cn } from '@/lib/cn'

const markup = themeableBrandSvg(raw, 'h-auto w-full overflow-visible')

/**
 * brand/animation/nxt-logo-build.svg, inlined so the wordmark follows the theme. Remount (change `key`) to replay.
 * `still` shows the finished lockup with no animation (the checks that pop and vanish stay hidden).
 */
export function LogoBuild({ className, still }: { className?: string; still?: boolean }) {
  return (
    <span
      className={cn('block', still && '[&_*]:animate-none! [&_.ncb]:hidden', className)}
      role="img"
      aria-label="nxt"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}
