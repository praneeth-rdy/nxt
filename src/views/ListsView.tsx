import { motion } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/Button'
import { BrandIcon } from '@/components/brand/BrandIcon'
import { cn } from '@/lib/cn'
import { useData } from '@/store/data'

const tile = { tangerine: 'bg-tangerine', lime: 'bg-lime', lilac: 'bg-lilac', ink: 'bg-surface ring-1 ring-line text-fg' } as const

export function ListsView() {
  const lists = useData((s) => s.lists)
  const tasks = useData((s) => s.tasks)
  const addList = useData((s) => s.addList)
  const navigate = useNavigate()

  return (
    <div className="mx-auto max-w-2xl px-5 pt-2 md:pt-10">
      <PageHeader title="lists">
        <Button variant="soft" size="sm" onClick={() => navigate(`/list/${addList('new list')}?rename=1`)}>
          + new list
        </Button>
      </PageHeader>
      <div className="grid grid-cols-2 gap-3">
        {lists.map((l, i) => {
          const n = tasks.filter((t) => t.listId === l.id && !t.done).length
          return (
            <motion.div key={l.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03, duration: 0.32, ease: [0.3, 1.3, 0.6, 1] }}>
              <Link to={`/list/${l.id}`} className={cn('flex aspect-[4/3] flex-col justify-between rounded-card p-4 text-ink active:scale-[0.98]', tile[l.color])}>
                <span className="text-2xl">{l.emoji}</span>
                <span>
                  <span className="block truncate font-display text-lg font-extrabold tracking-brand">{l.name}</span>
                  <span className="font-mono text-xs opacity-70">{n} open</span>
                </span>
              </Link>
            </motion.div>
          )
        })}
        <Link to="/later" className="flex aspect-[4/3] flex-col justify-between rounded-card bg-surface p-4 ring-1 ring-line">
          <BrandIcon name="later" className="size-7" />
          <span className="font-display text-lg font-extrabold tracking-brand">later</span>
        </Link>
      </div>
    </div>
  )
}
