import { useEffect } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { EmptyState, LoadError } from '@/components/ui/states'
import { useSlotUpdates } from '@/features/realtime/hooks'
import { addDays, DAY_NAMES, dayOfWeekOf, formatDate, formatTime, salonDate } from '@/lib/datetime'
import { cn } from '@/lib/utils'
import { useAvailability, useAvailableDays } from '../api'
import { groupSlots } from '../slots'

/** Backend dozvoljava najviše 62 dana po upitu za /availability/days. */
const MAX_STRIP_DAYS = 60

/**
 * Izbor datuma (traka dana) i slobodnog termina. Dani bez slobodnih termina su isključeni;
 * slotovi se osvežavaju u realnom vremenu.
 */
export function SlotPicker({
  serviceId,
  barberId,
  maxDaysAhead,
  date,
  onDateChange,
  selected,
  onSelect,
}: {
  serviceId: string
  /** null = bilo koji frizer */
  barberId: string | null
  maxDaysAhead: number
  date: string | undefined
  onDateChange: (date: string) => void
  selected: string | undefined
  onSelect: (startsAt: string) => void
}) {
  const today = salonDate()
  const lastDay = addDays(today, Math.min(maxDaysAhead, MAX_STRIP_DAYS))
  const days = useAvailableDays({ serviceId, barberId, from: today, to: lastDay })
  const availableDates = days.data?.dates

  // Podrazumevano prvi dan koji ima slobodan termin.
  const firstAvailable = availableDates?.[0]
  const dateIsValid = date !== undefined && (availableDates?.includes(date) ?? true)
  useEffect(() => {
    if (!dateIsValid && firstAvailable) onDateChange(firstAvailable)
  }, [dateIsValid, firstAvailable, onDateChange])

  const activeDate = dateIsValid ? date : undefined
  const availability = useAvailability({ serviceId, barberId, date: activeDate })
  useSlotUpdates(activeDate)

  if (days.isPending) return <Spinner label="Učitavanje slobodnih dana" />
  if (days.isError) return <LoadError error={days.error} onRetry={() => void days.refetch()} />

  if (!availableDates || availableDates.length === 0) {
    return (
      <EmptyState title="Nema slobodnih termina u narednom periodu">
        Probajte sa drugim frizerom ili pozovite salon.
      </EmptyState>
    )
  }

  const strip: string[] = []
  for (let d = today; d <= lastDay; d = addDays(d, 1)) strip.push(d)

  return (
    <div className="grid gap-5">
      <div
        role="group"
        aria-label="Datum"
        className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2"
      >
        {strip.map((d) => {
          const isAvailable = availableDates.includes(d)
          const isSelected = d === activeDate
          return (
            <button
              key={d}
              type="button"
              disabled={!isAvailable}
              aria-pressed={isSelected}
              aria-label={formatDate(d)}
              onClick={() => onDateChange(d)}
              className={cn(
                'grid w-16 shrink-0 snap-start justify-items-center gap-0.5 rounded-control border px-2 py-2 transition-colors',
                isSelected
                  ? 'border-accent bg-foam text-ink'
                  : 'border-chrome bg-surface hover:border-ink-muted',
                !isAvailable &&
                  'border-transparent bg-transparent text-ink-muted/60 hover:border-transparent',
              )}
            >
              <span className="text-xs">
                {d === today ? 'Danas' : DAY_NAMES[dayOfWeekOf(d)].short}
              </span>
              <span className="font-sign text-2xl leading-none font-bold">
                {Number(d.slice(8))}
              </span>
              <span className="text-xs">{formatDate(d, 'MMM').toLowerCase()}</span>
            </button>
          )
        })}
      </div>

      {activeDate && (
        <div className="grid gap-4" aria-live="polite">
          <p className="font-medium">{formatDate(activeDate)}</p>

          {availability.isPending ? (
            <Spinner label="Učitavanje termina" />
          ) : availability.isError ? (
            <LoadError error={availability.error} onRetry={() => void availability.refetch()} />
          ) : availability.data.slots.length === 0 ? (
            <p className="text-ink-muted">
              Svi termini za ovaj dan su upravo popunjeni. Izaberite drugi dan.
            </p>
          ) : (
            groupSlots(availability.data.slots).map((group) => (
              <div key={group.label} className="grid gap-2">
                <p className="text-sm text-ink-muted">{group.label}</p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
                  {group.slots.map((slot) => (
                    <button
                      key={slot.startsAt}
                      type="button"
                      aria-pressed={slot.startsAt === selected}
                      onClick={() => onSelect(slot.startsAt)}
                      className={cn(
                        'h-11 rounded-control border font-medium tabular-nums transition-colors',
                        slot.startsAt === selected
                          ? 'border-accent bg-accent text-accent-ink'
                          : 'border-chrome bg-surface hover:border-accent',
                      )}
                    >
                      {formatTime(slot.startsAt)}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
