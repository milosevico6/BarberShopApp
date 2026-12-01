import { X } from 'lucide-react'
import { useToastStore } from '@/lib/toast'
import { cn } from '@/lib/utils'

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 grid justify-items-end gap-2 sm:left-auto sm:w-96"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            'pointer-events-auto flex w-full items-start gap-3 rounded-panel border border-l-4 border-chrome bg-surface px-4 py-3 text-sm',
            t.tone === 'error' ? 'border-l-leather' : 'border-l-accent',
          )}
        >
          <p className="flex-1">{t.message}</p>
          <button
            type="button"
            aria-label="Zatvori obaveštenje"
            className="rounded-control text-ink-muted hover:text-ink"
            onClick={() => dismiss(t.id)}
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
