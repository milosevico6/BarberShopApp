import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-11 w-full rounded-control border border-chrome bg-surface px-3 text-base text-ink transition-colors',
        'placeholder:text-ink-muted/70 hover:border-ink-muted focus-visible:border-accent focus-visible:outline-1 focus-visible:outline-offset-0',
        'aria-invalid:border-leather aria-invalid:focus-visible:outline-leather',
        className,
      )}
      {...props}
    />
  )
}
