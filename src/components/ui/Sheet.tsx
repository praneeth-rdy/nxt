import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { usingKeyboard } from '@/lib/inputModality'

const SPRING = [0.3, 1.3, 0.6, 1] as const

/**
 * Bottom sheet on mobile, centered dialog on desktop.
 * Radix handles focus trap, Esc and aria; motion handles the brand spring.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  hideTitle,
  children,
  className,
  position = 'center',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  hideTitle?: boolean
  children: ReactNode
  className?: string
  position?: 'center' | 'top'
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] dark:bg-black/55"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              asChild
              forceMount
              onCloseAutoFocus={(e) => {
                // Hand focus back to the opener only for keyboard users; after a click it would just leave a stray ring.
                if (!usingKeyboard()) e.preventDefault()
              }}
            >
              <motion.div
                className={cn(
                  'fixed z-50 flex max-h-[92dvh] flex-col overflow-hidden bg-surface text-fg outline-none',
                  'inset-x-0 bottom-0 rounded-t-[28px] pb-safe',
                  'md:inset-x-auto md:bottom-auto md:left-1/2 md:w-[min(560px,calc(100vw-48px))] md:-translate-x-1/2 md:rounded-card md:pb-0',
                  position === 'top' ? 'md:top-[14vh]' : 'md:top-1/2 md:-translate-y-1/2',
                  className,
                )}
                initial={{ y: 40, opacity: 0, scale: 0.98 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 24, opacity: 0, scale: 0.98, transition: { duration: 0.16, ease: [0.2, 0.8, 0.3, 1] } }}
                transition={{ duration: 0.32, ease: SPRING }}
              >
                <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line-strong md:hidden" aria-hidden="true" />
                <Dialog.Title className={hideTitle ? 'sr-only' : 'px-6 pt-5 font-display text-xl font-extrabold tracking-brand lowercase'}>{title}</Dialog.Title>
                {description ? (
                  <Dialog.Description className="px-6 pt-1 text-sm text-muted">{description}</Dialog.Description>
                ) : (
                  <Dialog.Description className="sr-only">{title}</Dialog.Description>
                )}
                {children}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
