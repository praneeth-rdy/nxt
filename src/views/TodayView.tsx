import { format } from 'date-fns'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { SortableTaskList } from '@/components/task/SortableTaskList'
import { TaskRow } from '@/components/task/TaskRow'
import { Button } from '@/components/ui/Button'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { copy } from '@/lib/copy'
import { todayKey } from '@/lib/dates'
import { useData } from '@/store/data'
import { doneOn, todayTasks } from '@/store/selectors'
import { useUI } from '@/store/ui'

export function TodayView() {
  const tasks = useData((s) => s.tasks)
  const openQuickAdd = useUI((s) => s.openQuickAdd)
  const open = todayTasks(tasks)
  const done = doneOn(tasks, todayKey())
  const [showDone, setShowDone] = useState(true)

  return (
    <div className="mx-auto max-w-2xl px-5 pt-2 md:pt-10">
      <PageHeader title="today" kicker={format(new Date(), 'EEEE d MMMM').toLowerCase()}>
        <p className="font-mono text-sm text-muted">
          <span className="text-fg">{open.length}</span> left · <span className="text-fg">{done.length}</span> done
        </p>
      </PageHeader>

      {open.length === 0 ? (
        done.length > 0 ? (
          <EmptyState icon="cleared" title={copy.emptyNext.title} body={copy.emptyNext.body} />
        ) : (
          <EmptyState icon="today" title={copy.emptyToday.title} body={copy.emptyToday.body} tone="plain">
            <Button variant="primary" onClick={() => openQuickAdd()}>
              <BrandIcon name="quick-add" /> add a task
            </Button>
          </EmptyState>
        )
      ) : (
        <SortableTaskList tasks={open} />
      )}

      {done.length > 0 && (
        <section className="pt-8">
          <button onClick={() => setShowDone((v) => !v)} className="flex h-10 items-center gap-2 font-mono text-[11px] tracking-wider text-muted uppercase" aria-expanded={showDone}>
            <motion.span animate={{ rotate: showDone ? 90 : 0 }} transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}>
              <BrandIcon name="next" className="size-3.5" />
            </motion.span>
            done today · {done.length}
          </button>
          <AnimatePresence initial={false}>
            {showDone && (
              <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="grid gap-2 overflow-hidden">
                <AnimatePresence initial={false}>
                  {done.map((t) => (
                    <li key={t.id}>
                      <TaskRow task={t} />
                    </li>
                  ))}
                </AnimatePresence>
              </motion.ul>
            )}
          </AnimatePresence>
        </section>
      )}
    </div>
  )
}
