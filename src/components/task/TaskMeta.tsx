import { BrandIcon } from '@/components/brand/BrandIcon'
import { Chip, listDot } from '@/components/ui/Chip'
import { formatTime, relativeDayLabel, todayKey } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'
import { isSnoozed } from '@/store/selectors'
import type { Task } from '@/store/schema'

export function TaskMeta({ task, showDay = true, hideList, className }: { task: Task; showDay?: boolean; hideList?: boolean; className?: string }) {
  const list = useData((s) => (task.listId ? s.lists.find((l) => l.id === task.listId) : undefined))
  const today = todayKey()
  const parts = []
  if (isSnoozed(task)) parts.push(<Chip key="snz" tone="later">tonight</Chip>)
  if (showDay && task.day && task.day !== today) parts.push(<span key="d" className="text-xs text-muted">{relativeDayLabel(task.day)}</span>)
  if (task.someday && showDay) parts.push(<span key="s" className="text-xs text-muted">someday</span>)
  if (task.time) parts.push(<span key="t" className="font-mono text-xs text-muted">{formatTime(task.time)}</span>)
  if (list && !hideList)
    parts.push(
      <span key="l" className="inline-flex items-center gap-1.5 text-xs text-muted">
        <span className={cn('size-2 rounded-full', listDot[list.color])} />
        {list.name}
      </span>,
    )
  if (task.priority > 0)
    parts.push(
      <span key="p" className="inline-flex items-center" aria-label={task.priority === 2 ? 'top priority' : 'priority'}>
        <BrandIcon name="priority" className="size-3.5" />
        {task.priority === 2 && <BrandIcon name="priority" className="-ml-1 size-3.5" />}
      </span>,
    )
  if (task.notes) parts.push(<span key="n" className="text-xs text-muted">· notes</span>)
  if (!parts.length) return null
  return <div className={cn('flex flex-wrap items-center gap-x-2.5 gap-y-1', className)}>{parts}</div>
}
