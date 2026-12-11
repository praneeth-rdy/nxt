import { format, nextSaturday, addDays } from 'date-fns'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { Sheet } from '@/components/ui/Sheet'
import { Kbd } from '@/components/ui/Kbd'
import { laterTask } from '@/lib/actions'
import { TONIGHT_HOUR } from '@/lib/dates'
import type { LaterOption } from '@/store/data'
import { useData } from '@/store/data'
import { useUI } from '@/store/ui'

const options = (now: Date): { key: LaterOption; label: string; hint: string; hotkey: string }[] => [
  ...(now.getHours() < TONIGHT_HOUR + 3 ? [{ key: 'tonight' as const, label: 'tonight', hint: now.getHours() < TONIGHT_HOUR ? 'after 6pm' : 'in a few hours', hotkey: '1' }] : []),
  { key: 'tomorrow', label: 'tomorrow', hint: format(addDays(now, 1), 'EEE').toLowerCase(), hotkey: '2' },
  // Skip "weekend" on Fridays, when it would be the same day as "tomorrow".
  ...(now.getDay() === 5 ? [] : [{ key: 'weekend' as const, label: now.getDay() === 6 || now.getDay() === 0 ? 'next weekend' : 'this weekend', hint: format(now.getDay() === 6 ? addDays(now, 7) : nextSaturday(now), 'EEE d').toLowerCase(), hotkey: '3' }]),
  { key: 'nextweek', label: 'next week', hint: format(addDays(now, 7), 'EEE d').toLowerCase(), hotkey: '4' },
  { key: 'someday', label: 'someday', hint: 'no date', hotkey: '5' },
]

export function LaterMenu() {
  const later = useUI((s) => s.later)
  const close = useUI((s) => s.closeLater)
  const task = useData((s) => (later ? s.tasks.find((t) => t.id === later.id) : undefined))
  const opts = options(new Date())

  const pick = (key: LaterOption) => {
    if (!later) return
    laterTask(later.id, key)
    close(false)
  }

  return (
    <Sheet open={!!later} onOpenChange={(o) => !o && close(true)} title="later. no stress." description={task ? `when should “${task.title}” come back?` : undefined}>
      <div
        className="grid gap-1.5 p-4 pt-4"
        onKeyDown={(e) => {
          const o = opts.find((x) => x.hotkey === e.key)
          if (o) {
            e.preventDefault()
            pick(o.key)
          }
        }}
      >
        {opts.map((o, i) => (
          <button
            key={o.key}
            autoFocus={i === 0}
            onClick={() => pick(o.key)}
            className="group flex h-14 items-center gap-3 rounded-row px-4 text-left transition-colors outline-none hover:bg-lilac hover:text-ink focus-visible:bg-lilac focus-visible:text-ink"
          >
            <BrandIcon name={o.key === 'someday' ? 'lists' : o.key === 'tonight' ? 'later' : 'calendar'} className="size-5" />
            <span className="flex-1 font-semibold">{o.label}</span>
            <span className="font-mono text-xs text-muted group-hover:text-ink/70 group-focus-visible:text-ink/70">{o.hint}</span>
            <Kbd className="hidden md:inline-grid">{o.hotkey}</Kbd>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
