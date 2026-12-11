import { AnimatePresence } from 'motion/react'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { TaskRow } from '@/components/task/TaskRow'
import { copy } from '@/lib/copy'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'
import { laterGroups } from '@/store/selectors'

export function LaterView() {
  const tasks = useData((s) => s.tasks)
  const groups = laterGroups(tasks)
  const count = groups.reduce((n, g) => n + g.tasks.length, 0)

  return (
    <div className="mx-auto max-w-2xl px-5 pt-2 md:pt-10">
      <PageHeader title="later" kicker="parked, not forgotten">
        <p className="font-mono text-sm text-muted">
          <span className="text-fg">{count}</span> waiting
        </p>
      </PageHeader>

      {groups.length === 0 ? (
        <EmptyState icon="later" title={copy.emptyLater.title} body={copy.emptyLater.body} tone="lilac" />
      ) : (
        <div className="grid gap-8">
          {groups.map((g) => (
            <section key={g.key}>
              <h2 className="flex items-center gap-2 pb-2.5">
                <span className={cn('rounded-full px-2.5 py-1 font-mono text-[11px] tracking-wider uppercase', g.key === 'someday' ? 'bg-surface-2 text-muted' : 'bg-lilac text-ink')}>{g.key}</span>
                <span className="font-mono text-xs text-muted">{g.tasks.length}</span>
              </h2>
              <ul className="grid gap-2">
                <AnimatePresence initial={false}>
                  {g.tasks.map((t, i) => (
                    <li key={t.id}>
                      <TaskRow task={t} index={i} mode="later" showDay={g.key !== 'tomorrow'} />
                    </li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
