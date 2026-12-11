import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { ChevronMorph } from '@/components/brand/ChevronMorph'
import { CroppedChevron } from '@/components/brand/Logo'
import { LogoBuild } from '@/components/brand/LogoBuild'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'
import { useSettings } from '@/store/settings'

const SPRING = [0.3, 1.3, 0.6, 1] as const

const steps = [
  { bg: 'bg-bg text-fg', key: 'hello' },
  { bg: 'bg-tangerine text-ink', key: 'one' },
  { bg: 'bg-lime text-ink', key: 'swipe' },
  { bg: 'bg-lilac text-ink', key: 'type' },
] as const

export function Onboarding() {
  const [step, setStep] = useState(0)
  // If the splash is still up, it's playing the logo build right now: show the finished lockup here
  // instead of building it a second time. Replaying from settings (no splash) animates it.
  const [afterSplash] = useState(() => !!document.getElementById('splash'))
  const set = useSettings((s) => s.set)
  const seed = useData((s) => s.seedSamples)
  const hasTasks = useData((s) => s.tasks.length > 0)
  const finish = (withSamples: boolean) => {
    if (withSamples && !hasTasks) seed()
    set({ onboarded: true })
  }
  const s = steps[step]

  // Enter or → moves forward, ← goes back. No auto-focused button, so no stray focus ring.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ignore keys once onboarding is finishing (it's still mounted while it animates out) and keys typed into fields.
      if (useSettings.getState().onboarded) return
      if ((e.target as HTMLElement).closest('button, input, textarea, [contenteditable]')) return
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault()
        if (step < steps.length - 1) setStep(step + 1)
        else finish(true)
      } else if (e.key === 'ArrowLeft' && step > 0) setStep(step - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <motion.div
      className={cn('fixed inset-0 z-[70] flex flex-col overflow-hidden transition-colors duration-300', s.bg)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to nxt"
    >
      {step > 0 && <CroppedChevron className="-right-[30%] top-1/2 h-[110%] -translate-y-1/2 text-ink opacity-20 md:-right-[10%]" />}

      <div className="flex items-center justify-between px-6 pt-[max(env(safe-area-inset-top),20px)]">
        <div className="flex gap-1.5" role="img" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((_, i) => (
            <motion.span key={i} className={cn('h-1.5 rounded-full', step > 0 ? 'bg-ink' : 'bg-fg')} animate={{ width: i === step ? 28 : 8, opacity: i <= step ? 1 : 0.25 }} transition={{ duration: 0.32, ease: SPRING }} />
          ))}
        </div>
        <button onClick={() => finish(false)} className={cn('h-10 px-2 text-sm font-semibold', step > 0 ? 'text-ink/70' : 'text-muted')}>
          skip
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          className="relative mx-auto flex w-full max-w-xl flex-1 flex-col justify-end px-6 pb-6 md:justify-center"
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40, transition: { duration: 0.15 } }}
          transition={{ duration: 0.32, ease: SPRING }}
        >
          {step === 0 && (
            <>
              <LogoBuild still={afterSplash} className="-ml-6 w-64 md:w-80" />
              <h1 className="mt-4 font-display text-5xl leading-[0.95] font-extrabold tracking-brand md:text-7xl">
                just the
                <br />
                next thing.
              </h1>
              <p className="mt-4 max-w-sm text-lg text-muted">a to-do app that shows you one thing at a time. that’s the whole trick.</p>
            </>
          )}
          {step === 1 && (
            <>
              <div className="mb-10 w-full max-w-xs rotate-[-3deg] rounded-card bg-ink p-5 text-oat">
                <span className="rounded-full bg-tangerine px-2.5 py-0.5 font-mono text-[11px] text-ink">next</span>
                <p className="mt-10 font-display text-3xl leading-none font-extrabold tracking-brand">reply to the group chat</p>
              </div>
              <h1 className="font-display text-5xl leading-[0.95] font-extrabold tracking-brand md:text-6xl">one thing. then the next.</h1>
              <p className="mt-4 max-w-sm text-lg text-ink/75">no wall of tasks. just the next card, big and clear.</p>
            </>
          )}
          {step === 2 && (
            <>
              <SwipeDemo />
              <h1 className="font-display text-5xl leading-[0.95] font-extrabold tracking-brand md:text-6xl">swipe right. done.</h1>
              <p className="mt-4 max-w-sm text-lg text-ink/75">swipe left for later. no stress, it comes back when you said.</p>
            </>
          )}
          {step === 3 && (
            <>
              <div className="mb-10 w-full max-w-sm rounded-row bg-oat p-4 text-ink">
                <p className="text-lg">
                  gym <mark className="rounded-md bg-tangerine/30 px-0.5 text-ink">tmrw 7am</mark> <mark className="rounded-md bg-lime px-0.5 text-ink">#health</mark>{' '}
                  <mark className="rounded-md bg-tangerine/50 px-0.5 text-ink">!</mark>
                </p>
                <p className="mt-2 font-mono text-xs text-ink/60">tomorrow · 7am · health · important</p>
              </div>
              <h1 className="font-display text-5xl leading-[0.95] font-extrabold tracking-brand md:text-6xl">type like you text.</h1>
              <p className="mt-4 max-w-sm text-lg text-ink/75">dates, lists and priority get picked up as you type. press N anywhere to add.</p>
            </>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="relative mx-auto flex w-full max-w-xl gap-2 px-6 pb-[max(env(safe-area-inset-bottom),24px)]">
        {step < steps.length - 1 ? (
          <Button size="lg" variant={step === 0 ? 'primary' : 'ink'} className="group flex-1 justify-center" onClick={() => setStep(step + 1)}>
            {step === 0 ? 'let’s go' : 'next'}
            <BrandIcon name="next" className={cn('size-5 transition-transform duration-200 ease-swipe group-hover:translate-x-1', step > 0 && '[&_path]:stroke-oat')} />
          </Button>
        ) : (
          <>
            <Button size="lg" variant="ink" className="flex-1 justify-center" onClick={() => finish(true)}>
              {hasTasks ? 'back to it' : 'start with examples'}
            </Button>
            {!hasTasks && (
              <Button size="lg" variant="outline" className="border-ink/30 text-ink hover:bg-ink/10 focus-visible:outline-ink" onClick={() => finish(false)}>
                start empty
              </Button>
            )}
          </>
        )}
      </div>
    </motion.div>
  )
}

function SwipeDemo() {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const t = setInterval(() => setDone((d) => !d), 1400)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="mb-10 flex items-center gap-4">
      <motion.div
        className="flex h-20 w-56 items-center gap-3 rounded-row bg-ink px-4 text-oat"
        animate={{ x: done ? 40 : 0, rotate: done ? 4 : 0 }}
        transition={{ duration: 0.32, ease: SPRING }}
      >
        <ChevronMorph done={done} className="size-10" />
        <span className="font-semibold">leg day</span>
      </motion.div>
      <BrandIcon name="swipe-done" className="size-10" />
    </div>
  )
}
