import type { ReactNode } from 'react'
import { errorMessage } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { Alert } from './alert'

/** Greška pri učitavanju sa dugmetom za ponovni pokušaj. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Alert>
      {errorMessage(error)}{' '}
      {onRetry && (
        <button type="button" className="font-medium underline" onClick={onRetry}>
          Pokušajte ponovo
        </button>
      )}
    </Alert>
  )
}

/** Prazno stanje: kaže šta nedostaje i šta korisnik može da uradi. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-3 rounded-panel border border-dashed border-chrome px-5 py-8">
      <p className="font-medium">{title}</p>
      {children && <div className="text-[0.9375rem] text-ink-muted">{children}</div>}
    </div>
  )
}

export function PageHeader({
  title,
  intro,
  actions,
}: {
  title: string
  intro?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-2">
        <h1 className="text-5xl font-extrabold sm:text-6xl">{title}</h1>
        {intro && <p className="max-w-[60ch] text-ink-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'accent' | 'danger'
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        tone === 'accent' && 'bg-foam text-accent-strong',
        tone === 'danger' && 'bg-leather-soft text-leather',
        tone === 'neutral' && 'bg-chrome-soft text-ink-muted',
      )}
    >
      {children}
    </span>
  )
}
