import { useEffect, useState } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { Button } from '@/components/ui/Button'
import { listDot } from '@/components/ui/Chip'
import { Sheet } from '@/components/ui/Sheet'
import { deleteTask, doneTask, undoneTask } from '@/lib/actions'
import { addDayKey, todayKey } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'
import type { Priority } from '@/store/schema'
import { useUI } from '@/store/ui'

const field = 'h-12 w-full rounded-row bg-surface-2 px-4 text-[15px] outline-none ring-tangerine focus:ring-2'

export function TaskSheet() {
  const id = useUI((s) => s.editingId)
  const edit = useUI((s) => s.edit)
  const askLater = useUI((s) => s.askLater)
  const task = useData((s) => s.tasks.find((t) => t.id === id))
  const lists = useData((s) => s.lists)
  const update = useData((s) => s.updateTask)
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    setTitle(task?.title ?? '')
    setNotes(task?.notes ?? '')
  }, [task?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (task && title.trim() && (title.trim() !== task.title || notes !== (task.notes ?? ''))) {
      update(task.id, { title: title.trim(), notes: notes.trim() || undefined })
    }
  }
  const close = () => {
    save()
    edit(null)
  }

  const today = todayKey()
  const quickDays = [
    { label: 'today', day: today },
    { label: 'tomorrow', day: addDayKey(today, 1) },
  ]

  return (
    <Sheet open={!!task} onOpenChange={(o) => !o && close()} title="edit task" hideTitle>
      {task && (
        <form
          className="flex flex-col gap-5 overflow-y-auto p-6"
          onSubmit={(e) => {
            e.preventDefault()
            close()
          }}
        >
          <textarea
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={save}
            rows={1}
            aria-label="Task title"
            className="field-sizing-content resize-none bg-transparent font-display text-2xl leading-tight font-extrabold tracking-brand outline-none"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                close()
              }
            }}
          />

          <section className="grid gap-2">
            <Label>when</Label>
            <div className="flex flex-wrap gap-2">
              {quickDays.map((q) => (
                <Pill key={q.label} active={task.day === q.day && !task.someday} onClick={() => update(task.id, { day: q.day, someday: false, snoozedUntil: undefined })}>
                  {q.label}
                </Pill>
              ))}
              <Pill active={!!task.someday} onClick={() => update(task.id, { day: undefined, time: undefined, someday: true, snoozedUntil: undefined })}>
                someday
              </Pill>
              <input
                type="date"
                aria-label="Pick a day"
                value={task.day ?? ''}
                onChange={(e) => update(task.id, { day: e.target.value || undefined, someday: !e.target.value, snoozedUntil: undefined })}
                className="h-10 rounded-full bg-surface-2 px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-tangerine"
              />
              <input
                type="time"
                aria-label="Pick a time"
                value={task.time ?? ''}
                onChange={(e) => update(task.id, { time: e.target.value || undefined })}
                className="h-10 rounded-full bg-surface-2 px-3 font-mono text-sm outline-none focus:ring-2 focus:ring-tangerine"
              />
            </div>
          </section>

          <section className="grid gap-2">
            <Label>list</Label>
            <div className="flex flex-wrap gap-2">
              <Pill active={!task.listId} onClick={() => update(task.id, { listId: undefined })}>
                none
              </Pill>
              {lists.map((l) => (
                <Pill key={l.id} active={task.listId === l.id} onClick={() => update(task.id, { listId: l.id })}>
                  <span className={cn('size-2 rounded-full', listDot[l.color])} />
                  {l.emoji} {l.name}
                </Pill>
              ))}
            </div>
          </section>

          <section className="grid gap-2">
            <Label>priority</Label>
            <div className="flex gap-2">
              {([0, 1, 2] as Priority[]).map((p) => (
                <Pill key={p} active={task.priority === p} onClick={() => update(task.id, { priority: p })}>
                  {p === 0 ? 'chill' : p === 1 ? 'important' : 'top'}
                  {p > 0 && <BrandIcon name="priority" className="size-3.5" />}
                </Pill>
              ))}
            </div>
          </section>

          <section className="grid gap-2">
            <Label>notes</Label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={save}
              rows={3}
              placeholder="links, details, whatever helps"
              className={cn(field, 'field-sizing-content h-auto min-h-24 resize-none py-3')}
            />
          </section>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {task.done ? (
              <Button type="button" variant="soft" onClick={() => undoneTask(task.id)}>
                not done yet
              </Button>
            ) : (
              <>
                <Button type="button" variant="done" onClick={() => { save(); doneTask(task.id); edit(null) }}>
                  <BrandIcon name="done" className="size-5" /> done
                </Button>
                <Button type="button" variant="later" onClick={() => { save(); edit(null); askLater(task.id) }}>
                  <BrandIcon name="later" className="size-5" /> later
                </Button>
              </>
            )}
            <div className="flex-1" />
            <Button type="button" variant="danger" size="sm" onClick={() => { edit(null); deleteTask(task.id) }}>
              delete
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  )
}

function Label({ children }: { children: string }) {
  return <span className="font-mono text-[11px] tracking-wider text-muted uppercase">{children}</span>
}

export function Pill({ active, onClick, children }: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors duration-100',
        active ? 'bg-ink text-oat dark:bg-night-text dark:text-ink' : 'bg-surface-2 text-fg hover:bg-line-strong',
      )}
    >
      {children}
    </button>
  )
}
