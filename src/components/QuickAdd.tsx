import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { Chip } from '@/components/ui/Chip'
import { Kbd } from '@/components/ui/Kbd'
import { Sheet } from '@/components/ui/Sheet'
import { copy } from '@/lib/copy'
import { formatTime, relativeDayLabel, todayKey } from '@/lib/dates'
import { cn } from '@/lib/cn'
import { parseQuickAdd, type TokenKind } from '@/lib/parseQuickAdd'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'

const tokenClass: Record<TokenKind, string> = {
  date: 'bg-tangerine/25',
  list: 'bg-lime/45 dark:bg-lime/30',
  priority: 'bg-tangerine/40',
  someday: 'bg-lilac/50',
}

export function QuickAdd() {
  const { open, defaults } = useUI((s) => s.quickAdd)
  const closeQuickAdd = useUI((s) => s.closeQuickAdd)
  const lists = useData((s) => s.lists)
  const addTask = useData((s) => s.addTask)
  const addList = useData((s) => s.addList)
  const [value, setValue] = useState('')
  const [added, setAdded] = useState<{ id: string; title: string }[]>([])
  const mirror = useRef<HTMLDivElement>(null)

  const parsed = useMemo(() => parseQuickAdd(value), [value])
  const existingList = parsed.listName ? lists.find((l) => l.name.toLowerCase() === parsed.listName!.toLowerCase()) : undefined
  const defaultList = defaults?.listId ? lists.find((l) => l.id === defaults.listId) : undefined

  const close = () => {
    closeQuickAdd()
    setValue('')
    setAdded([])
  }

  const submit = () => {
    if (!parsed.title) return
    const listId = parsed.listName ? (existingList?.id ?? addList(parsed.listName)) : defaults?.listId
    const day = parsed.someday ? undefined : (parsed.day ?? defaults?.day ?? todayKey())
    const id = addTask({
      title: parsed.title,
      day,
      time: parsed.time,
      someday: parsed.someday || undefined,
      priority: parsed.priority,
      listId,
    })
    setAdded((a) => [{ id, title: parsed.title }, ...a].slice(0, 4))
    setValue('')
  }

  // Inline highlight of recognized tokens, drawn behind a transparent-text input.
  const segments = useMemo(() => {
    const out: { text: string; kind?: TokenKind }[] = []
    let i = 0
    for (const t of parsed.tokens) {
      if (t.start > i) out.push({ text: value.slice(i, t.start) })
      out.push({ text: value.slice(t.start, t.end), kind: t.kind })
      i = t.end
    }
    out.push({ text: value.slice(i) })
    return out
  }, [parsed.tokens, value])

  const dayLabel = parsed.someday ? 'someday' : parsed.day ? relativeDayLabel(parsed.day) : defaults?.day ? relativeDayLabel(defaults.day) : 'today'

  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()} title="add the next thing" hideTitle position="top">
      <form
        className="p-3"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="flex items-center gap-3 rounded-row bg-surface-2 px-4">
          <BrandIcon name="quick-add" className="size-6" />
          <div className="relative h-14 flex-1 overflow-hidden text-[17px]">
            <div ref={mirror} aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre">
              {segments.map((s, i) => (
                <span key={i} className={cn(s.kind && 'rounded-md', s.kind && tokenClass[s.kind])}>
                  {s.text}
                </span>
              ))}
            </div>
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onScroll={(e) => mirror.current && (mirror.current.scrollLeft = e.currentTarget.scrollLeft)}
              placeholder={copy.quickAddPlaceholder}
              aria-label="New task"
              className="absolute inset-0 w-full bg-transparent text-transparent caret-tangerine outline-none placeholder:text-muted"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <button
            type="submit"
            disabled={!parsed.title}
            className="grid size-10 place-items-center rounded-full bg-tangerine text-ink transition-transform active:scale-95 disabled:opacity-30"
            aria-label="Add task"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        <div className="flex min-h-11 flex-wrap items-center gap-1.5 px-1 pt-3">
          <AnimatePresence mode="popLayout" initial={false}>
            <Pop key={`d-${dayLabel}-${parsed.time ?? ''}`}>
              <Chip tone={parsed.someday ? 'later' : 'accent'}>
                <BrandIcon name={parsed.someday ? 'later' : 'calendar'} className="size-3.5" />
                {dayLabel}
                {parsed.time && <span className="font-mono">· {formatTime(parsed.time)}</span>}
              </Chip>
            </Pop>
            {(parsed.listName || defaultList) && (
              <Pop key={`l-${parsed.listName ?? defaultList!.name}`}>
                <Chip>
                  #{parsed.listName ?? defaultList!.name}
                  {parsed.listName && !existingList && <span className="text-accent">· new list</span>}
                </Chip>
              </Pop>
            )}
            {parsed.priority > 0 && (
              <Pop key={`p-${parsed.priority}`}>
                <Chip tone="accent">
                  <BrandIcon name="priority" className="size-3.5" />
                  {parsed.priority === 2 ? 'top priority' : 'important'}
                </Chip>
              </Pop>
            )}
          </AnimatePresence>
          <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted md:flex">
            <Kbd>↵</Kbd> add <Kbd>esc</Kbd> close
          </span>
        </div>

        <AnimatePresence initial={false}>
          {added.length > 0 && (
            <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} className="overflow-hidden px-1 pb-1">
              {added.map((a) => (
                <motion.li
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}
                  className="flex items-center gap-2 py-1.5 text-sm text-muted"
                >
                  <BrandIcon name="done" className="size-4" /> added <span className="truncate text-fg">{a.title}</span>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>

        <p className="px-1 pt-2 pb-1 text-xs text-muted">
          tip: <span className="font-mono">tmrw</span>, <span className="font-mono">fri 6pm</span>, <span className="font-mono">#list</span>,{' '}
          <span className="font-mono">!</span> or <span className="font-mono">!!</span>, <span className="font-mono">someday</span>
        </p>
      </form>
    </Sheet>
  )
}

const Pop = ({ children, ref }: { children: React.ReactNode; ref?: React.Ref<HTMLSpanElement> }) => (
  <motion.span
    ref={ref}
    layout
    className="inline-flex"
    initial={{ scale: 0.6, opacity: 0 }}
    animate={{ scale: 1, opacity: 1 }}
    exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.1 } }}
    transition={{ duration: 0.24, ease: [0.3, 1.6, 0.6, 1] }}
  >
    {children}
  </motion.span>
)
