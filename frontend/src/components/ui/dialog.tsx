import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Modalni dijalog na ugrađenom <dialog> elementu: fokus ostaje unutra,
 * Escape zatvara, a fokus se posle vraća na dugme koje ga je otvorilo.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className={cn(
        'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-panel border border-chrome bg-tile p-0 text-ink backdrop:bg-black/50',
        className,
      )}
    >
      {open && (
        <div className="grid gap-5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="grid flex-1 gap-1">
              <h2 id={titleId} className="text-3xl font-bold">
                {title}
              </h2>
              {description && <p className="text-sm text-ink-muted">{description}</p>}
            </div>
            <button
              type="button"
              aria-label="Zatvori"
              className="rounded-control p-1.5 text-ink-muted hover:bg-chrome-soft hover:text-ink"
              onClick={onClose}
            >
              <X className="size-5" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
