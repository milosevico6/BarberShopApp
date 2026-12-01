import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Spinner({
  className,
  label = 'Učitavanje',
}: {
  className?: string
  label?: string
}) {
  return (
    <span role="status" className={cn('inline-flex items-center', className)}>
      <LoaderCircle className="size-5 animate-spin text-ink-muted" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function FullPageSpinner() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Spinner />
    </div>
  )
}
