import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Poruka na vrhu forme ili strane. role="alert" da je čitač ekrana odmah pročita. */
export function Alert({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-control border-l-4 border-leather bg-leather-soft px-4 py-3 text-sm text-ink',
        className,
      )}
    >
      {children}
    </div>
  )
}
