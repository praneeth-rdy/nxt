import { format } from 'date-fns'
import { motion } from 'motion/react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { CroppedChevron } from '@/components/brand/Logo'
import { AnimatedNumber } from '@/components/AnimatedNumber'
import { PageHeader } from '@/components/PageHeader'
import { copy } from '@/lib/copy'
import { addDayKey, fromDayKey, relativeDayLabel, todayKey, weekDays } from '@/lib/dates'
import { computeStreak } from '@/lib/streak'
import { useActivity, useData } from '@/store/data'
import { doneOn } from '@/store/selectors'

const WEEKS = 15

export function StreakView() {
  const doneLog = useActivity()
  const tasks = useData((s) => s.tasks)
  const { current, best, doneToday } = computeStreak(doneLog)
  const today = todayKey()
  const total = Object.values(doneLog).reduce((a, b) => a + b, 0)

  // Grid: columns are weeks (oldest left), rows Mon..Sun.
  const firstMonday = weekDays(addDayKey(today, -7 * (WEEKS - 1)))[0]
  const cols = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDayKey(firstMonday, w * 7 + d)))
  const level = (n: number) => (n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : 3)
  const fill = ['bg-white/8', 'bg-lime/35', 'bg-lime/65', 'bg-lime']

  const recentDays = Array.from({ length: 7 }, (_, i) => addDayKey(today, -i))
    .map((d) => ({ d, items: doneOn(tasks, d) }))
    .filter((x) => x.items.length)

  return (
    <div className="mx-auto max-w-2xl px-5 pt-2 md:pt-10">
      <PageHeader title="streak" kicker="no pressure. just receipts." />

      <section className="relative overflow-hidden rounded-card bg-tangerine p-6 text-ink md:p-8">
        <CroppedChevron className="-right-[14%] top-1/2 h-[130%] -translate-y-1/2 text-ink opacity-20" />
        <div className="relative flex items-center gap-2">
          <BrandIcon name="streak" className="size-7" />
          <span className="font-mono text-xs font-medium tracking-wider uppercase">{doneToday ? 'on today' : current ? 'keep it going today' : 'day one energy'}</span>
        </div>
        <motion.p
          key={current}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}
          className="relative mt-6 origin-left font-display text-[96px] leading-none font-extrabold tracking-brand md:text-[128px]"
        >
          <AnimatedNumber value={current} from={0} />
        </motion.p>
        <p className="relative mt-2 font-display text-xl font-bold tracking-brand">{current > 2 ? `W. ${copy.streakLine(current)}` : copy.streakLine(current)}</p>
        <div className="relative mt-6 flex gap-6 font-mono text-sm">
          <span>
            best <strong className="font-medium">{best}</strong>
          </span>
          <span>
            all-time done <strong className="font-medium">{total}</strong>
          </span>
        </div>
      </section>

      {/* Lime on Ink keeps the contrast in both themes */}
      <section className="mt-4 rounded-card bg-ink p-5 text-oat md:p-6" aria-label="Activity, last 15 weeks">
        <div className="flex items-center justify-between pb-4">
          <h2 className="font-semibold">last {WEEKS} weeks</h2>
          <span className="flex items-center gap-1 font-mono text-[11px] text-mist-dark">
            less {fill.map((f, i) => <span key={i} className={`size-3 rounded-[4px] ${f}`} />)} more
          </span>
        </div>
        <div className="flex gap-1">
          {cols.map((col, i) => (
            <div key={i} className="flex flex-1 flex-col gap-1">
              {col.map((d) => {
                const n = doneLog[d] ?? 0
                const future = d > today
                return (
                  <motion.span
                    key={d}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: i * 0.015, duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}
                    title={`${format(fromDayKey(d), 'EEE d MMM')}: ${n} done`}
                    className={`aspect-square w-full rounded-[4px] ${future ? 'bg-transparent' : fill[level(n)]} ${d === today ? 'ring-2 ring-tangerine' : ''}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </section>

      <section className="pt-8">
        <h2 className="pb-3 font-mono text-[11px] tracking-wider text-muted uppercase">recently done</h2>
        {recentDays.length === 0 ? (
          <p className="text-muted">{copy.emptyDone.body}</p>
        ) : (
          <div className="grid gap-5">
            {recentDays.map(({ d, items }) => (
              <div key={d}>
                <p className="pb-1.5 text-sm font-semibold">
                  {relativeDayLabel(d)} <span className="font-mono text-xs font-normal text-muted">· {items.length}</span>
                </p>
                <ul className="grid gap-1">
                  {items.map((t) => (
                    <li key={t.id} className="flex items-center gap-2.5 text-[15px] text-muted">
                      <BrandIcon name="done" className="size-4" />
                      <span className="truncate">{t.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
