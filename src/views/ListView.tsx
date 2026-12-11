import * as Popover from '@radix-ui/react-popover'
import { AnimatePresence } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { SortableTaskList } from '@/components/task/SortableTaskList'
import { TaskRow } from '@/components/task/TaskRow'
import { Button } from '@/components/ui/Button'
import { listDot } from '@/components/ui/Chip'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { copy } from '@/lib/copy'
import { cn } from '@/lib/cn'
import { LIST_COLORS, useData } from '@/store/data'
import { listTasks } from '@/store/selectors'
import { useUI } from '@/store/ui'

const EMOJI = ['✦', '📚', '💪', '🫧', '🏠', '💼', '🎧', '🛒', '✈️', '🎨', '🌱', '🍜', '💸', '🎮', '❤️', '🧠']

export function ListView() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const list = useData((s) => s.lists.find((l) => l.id === id))
  const tasks = useData((s) => s.tasks)
  const updateList = useData((s) => s.updateList)
  const deleteList = useData((s) => s.deleteList)
  const openQuickAdd = useUI((s) => s.openQuickAdd)
  const [renaming, setRenaming] = useState(params.get('rename') === '1')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (renaming) input.current?.select()
  }, [renaming])

  if (!list) return <Navigate to="/" replace />
  const { open, done } = listTasks(tasks, list.id)

  const finishRename = (value: string) => {
    if (value.trim()) updateList(list.id, { name: value.trim() })
    setRenaming(false)
    if (params.has('rename')) setParams({}, { replace: true })
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-2 md:pt-10">
      <header className="flex items-center gap-3 pb-6">
        <Popover.Root>
          <Popover.Trigger asChild>
            <button className={cn('grid size-14 shrink-0 place-items-center rounded-[18px] text-2xl', listDot[list.color])} aria-label="Change emoji and color">
              {list.emoji}
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content sideOffset={8} align="start" className="z-50 w-72 rounded-card bg-surface p-4 shadow-[0_24px_60px_-20px_rgb(21_19_26/0.4)] ring-1 ring-line">
              <div className="grid grid-cols-8 gap-1">
                {EMOJI.map((e) => (
                  <button key={e} onClick={() => updateList(list.id, { emoji: e })} className={cn('grid size-8 place-items-center rounded-lg text-lg hover:bg-surface-2', list.emoji === e && 'bg-surface-2')}>
                    {e}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                {LIST_COLORS.map((c) => (
                  <button key={c} onClick={() => updateList(list.id, { color: c })} aria-label={c} className={cn('size-8 rounded-full ring-offset-2 ring-offset-surface', listDot[c], list.color === c && 'ring-2 ring-fg')} />
                ))}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs text-muted">
            {open.length} open · {done.length} done
          </p>
          {renaming ? (
            <input
              ref={input}
              autoFocus
              defaultValue={list.name}
              aria-label="List name"
              onBlur={(e) => finishRename(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') finishRename(e.currentTarget.value)
                if (e.key === 'Escape') setRenaming(false)
              }}
              className="w-full bg-transparent font-display text-3xl font-extrabold tracking-brand outline-none md:text-4xl"
            />
          ) : (
            <h1 onDoubleClick={() => setRenaming(true)} className="truncate font-display text-3xl font-extrabold tracking-brand md:text-4xl">
              {list.name}
            </h1>
          )}
        </div>

        <Popover.Root open={confirmDelete ? true : undefined} onOpenChange={(o) => !o && setConfirmDelete(false)}>
          <Popover.Trigger asChild>
            <Button variant="ghost" size="icon" aria-label="List options">
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="19" cy="12" r="2" />
              </svg>
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content sideOffset={4} align="end" className="z-50 grid w-60 gap-1 rounded-card bg-surface p-2 shadow-[0_24px_60px_-20px_rgb(21_19_26/0.4)] ring-1 ring-line">
              {confirmDelete ? (
                <div className="grid gap-2 p-2">
                  <p className="text-sm">Delete this list? Its tasks stay, without a list.</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="soft" onClick={() => setConfirmDelete(false)}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        deleteList(list.id)
                        navigate('/')
                      }}
                    >
                      Delete list
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Popover.Close asChild>
                    <button className="h-11 rounded-row px-3 text-left text-[15px] hover:bg-surface-2" onClick={() => setRenaming(true)}>
                      rename
                    </button>
                  </Popover.Close>
                  <button className="h-11 rounded-row px-3 text-left text-[15px] text-accent hover:bg-surface-2" onClick={() => setConfirmDelete(true)}>
                    delete list
                  </button>
                </>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </header>

      {open.length === 0 ? (
        <EmptyState icon="lists" title={copy.emptyList.title} body={copy.emptyList.body} tone="plain">
          <Button variant="primary" onClick={() => openQuickAdd({ listId: list.id })}>
            <BrandIcon name="quick-add" /> add to {list.name}
          </Button>
        </EmptyState>
      ) : (
        <SortableTaskList tasks={open} hideList />
      )}

      {done.length > 0 && (
        <section className="pt-8">
          <p className="pb-2 font-mono text-[11px] tracking-wider text-muted uppercase">done · {done.length}</p>
          <ul className="grid gap-2">
            <AnimatePresence initial={false}>
              {done.slice(0, 20).map((t) => (
                <li key={t.id}>
                  <TaskRow task={t} hideList />
                </li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}
    </div>
  )
}
