import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'done' | 'later' | 'ghost' | 'soft' | 'outline' | 'danger'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<Variant, string> = {
  // Text on Tangerine, Lime and Lilac is always Ink.
  primary: 'bg-tangerine text-ink hover:brightness-105',
  done: 'bg-lime text-ink hover:brightness-105',
  later: 'bg-lilac text-ink hover:brightness-105',
  ghost: 'bg-transparent text-fg hover:bg-surface-2',
  soft: 'bg-surface-2 text-fg hover:bg-line-strong',
  outline: 'border border-line-strong bg-transparent text-fg hover:bg-surface-2',
  danger: 'bg-surface-2 text-accent hover:bg-line-strong',
}
const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-12 px-5 text-[15px] gap-2',
  lg: 'h-14 px-7 text-base gap-2.5',
  icon: 'size-12 justify-center',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'soft', size = 'md', className, ...props }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex shrink-0 items-center rounded-full font-semibold whitespace-nowrap select-none',
        'transition-[transform,filter,background-color] duration-100 ease-out active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  )
})
