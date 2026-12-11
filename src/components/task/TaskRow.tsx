import { motion } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { bringBack, doneTask, undoneTask } from '@/lib/actions'
import { cn } from '@/lib/cn'
import { useUI } from '@/store/ui'
import type { Task } from '@/store/schema'
import { CheckButton } from './CheckButton'
import { SwipeRow } from './SwipeRow'
import { TaskMeta } from './TaskMeta'

export function TaskRow({
  task,
  handle,
  showDay = true,
  hideList,
  mode = 'today',
  index = 0,
}: {
  task: Task
  handle?: ReactNode
  showDay?: boolean
  hideList?: boolean
  /** 'later' rows offer "now" instead of "later". */
  mode?: 'today' | 'later'
  /** Position in its list, for a short entrance stagger. */
  index?: number
}) {
  const edit = useUI((s) => s.edit)
  const askLater = useUI((s) => s.askLater)
  const dragged = useRef(false)

  const row = (
    <div
      className={cn(
        'group relative flex min-h-16 items-center gap-3 rounded-row bg-surface py-2.5 pr-2 pl-4',
        'ring-1 ring-line transition-[box-shadow,transform] duration-200 ease-swipe hover:-translate-y-px hover:ring-line-strong',
      )}
      onClick={() => !dragged.current && edit(task.id)}
    >
      <CheckButton checked={task.done} onToggle={() => (task.done ? undoneTask(task.id) : doneTask(task.id))} label={task.done ? `Mark "${task.title}" not done` : `Mark "${task.title}" done`} />
      <button
        type="button"
        className="min-w-0 flex-1 cursor-pointer py-1 text-left outline-none"
        onClick={(e) => {
          e.stopPropagation()
          if (!dragged.current) edit(task.id)
        }}
      >
        <span className={cn('block truncate text-[15px] leading-snug font-medium', task.done && 'text-muted line-through decoration-1')}>{task.title}</span>
        <TaskMeta task={task} showDay={showDay} hideList={hideList} className="mt-1" />
      </button>
      {!task.done && (
        <div className="flex items-center opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          {mode === 'later' ? (
            <button
              type="button"
              className="flex h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold text-accent hover:bg-surface-2"
              onClick={(e) => {
                e.stopPropagation()
                bringBack(task.id)
              }}
              aria-label={`Move "${task.title}" to today`}
            >
              today <BrandIcon name="next" className="size-4 text-accent" />
            </button>
          ) : (
            <button
              type="button"
              className="grid size-10 place-items-center rounded-full hover:bg-surface-2"
              onClick={(e) => {
                e.stopPropagation()
                askLater(task.id)
              }}
              aria-label={`Move "${task.title}" to later`}
            >
              <BrandIcon name="later" className="size-5" />
            </button>
          )}
        </div>
      )}
      {handle}
    </div>
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0, transition: { duration: 0.26, ease: [0.2, 0.8, 0.3, 1] } }}
      transition={{ duration: 0.32, delay: Math.min(index, 8) * 0.035, ease: [0.3, 1.3, 0.6, 1] }}
    >
      {task.done ? (
        row
      ) : (
        <SwipeRow wasDragged={dragged} onDone={() => doneTask(task.id)} onLater={mode === 'today' ? () => askLater(task.id) : undefined}>
          {row}
        </SwipeRow>
      )}
    </motion.div>
  )
}
