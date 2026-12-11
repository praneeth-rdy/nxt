import type { ReactNode } from 'react'

export function PageHeader({ title, kicker, children }: { title: ReactNode; kicker?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 pb-6">
      <div className="min-w-0">
        {kicker && <p className="font-mono text-xs tracking-wide text-muted">{kicker}</p>}
        <h1 className="font-display text-3xl font-extrabold tracking-brand md:text-4xl">{title}</h1>
      </div>
      {children}
    </header>
  )
}
