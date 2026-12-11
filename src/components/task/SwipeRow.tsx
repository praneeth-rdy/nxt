import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { cn } from '@/lib/cn'

const SWIPE = [0.2, 0.8, 0.3, 1] as const
const THRESHOLD = 96

/**
 * Swipe right → done (Lime), swipe left → later (Lilac).
 * Every swipe has a button/keyboard alternative elsewhere in the row.
 */
export function SwipeRow({
  children,
  onDone,
  onLater,
  className,
  wasDragged,
}: {
  children: ReactNode
  onDone?: () => void
  onLater?: () => void
  className?: string
  /** Lets the row ignore the click that ends a drag. */
  wasDragged?: React.MutableRefObject<boolean>
}) {
  const x = useMotionValue(0)
  const ref = useRef<HTMLDivElement>(null)
  const doneOpacity = useTransform(x, [0, 24, THRESHOLD], [0, 0.6, 1])
  const laterOpacity = useTransform(x, [-THRESHOLD, -24, 0], [1, 0.6, 0])
  const doneIconScale = useTransform(x, [0, THRESHOLD, THRESHOLD + 30], [0.6, 1, 1.15])
  const laterIconScale = useTransform(x, [-THRESHOLD - 30, -THRESHOLD, 0], [1.15, 1, 0.6])

  const end = (_: unknown, info: PanInfo) => {
    const width = ref.current?.offsetWidth ?? 400
    const flung = Math.abs(info.velocity.x) > 600
    if (onDone && (info.offset.x > THRESHOLD || (flung && info.velocity.x > 0 && info.offset.x > 24))) {
      animate(x, width, { duration: 0.26, ease: SWIPE }).then(onDone)
    } else if (onLater && (info.offset.x < -THRESHOLD || (flung && info.velocity.x < 0 && info.offset.x < -24))) {
      animate(x, 0, { duration: 0.32, ease: [0.3, 1.3, 0.6, 1] })
      onLater()
    } else {
      animate(x, 0, { duration: 0.32, ease: [0.3, 1.3, 0.6, 1] })
    }
    setTimeout(() => wasDragged && (wasDragged.current = false), 0)
  }

  return (
    <div ref={ref} className={cn('relative isolate overflow-hidden rounded-row', className)}>
      {onDone && (
        <motion.div className="absolute inset-0 -z-10 flex items-center bg-lime pl-5 text-ink" style={{ opacity: doneOpacity }} aria-hidden="true">
          <motion.span style={{ scale: doneIconScale }} className="flex items-center gap-2 text-sm font-bold">
            <BrandIcon name="done" className="size-6" /> done
          </motion.span>
        </motion.div>
      )}
      {onLater && (
        <motion.div className="absolute inset-0 -z-10 flex items-center justify-end bg-lilac pr-5 text-ink" style={{ opacity: laterOpacity }} aria-hidden="true">
          <motion.span style={{ scale: laterIconScale }} className="flex items-center gap-2 text-sm font-bold">
            later <BrandIcon name="later" className="size-6" />
          </motion.span>
        </motion.div>
      )}
      <motion.div
        drag={onDone || onLater ? 'x' : false}
        dragDirectionLock
        dragConstraints={{ left: onLater ? -400 : 0, right: onDone ? 400 : 0 }}
        dragElastic={0.12}
        dragMomentum={false}
        onDragStart={() => wasDragged && (wasDragged.current = true)}
        onDragEnd={end}
        style={{ x, touchAction: 'pan-y' }}
      >
        {children}
      </motion.div>
    </div>
  )
}
