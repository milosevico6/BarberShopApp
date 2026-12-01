import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FullPageSpinner } from '@/components/ui/spinner'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { useAppointments } from '@/features/appointments/api'
import { StaffAppointmentList } from '@/features/appointments/components/StaffAppointmentList'
import { useMyBarber } from '@/features/barbers/api'
import { TimeOffSection } from '@/features/barbers/components/TimeOffSection'
import { addDays, formatDate, salonDate, startOfWeek } from '@/lib/datetime'
import { cn } from '@/lib/utils'

type View = 'day' | 'week'

const VIEWS: { view: View; label: string }[] = [
  { view: 'day', label: 'Dan' },
  { view: 'week', label: 'Nedelja' },
]

export function SchedulePage() {
  const barber = useMyBarber()
  const [view, setView] = useState<View>('day')
  const [anchor, setAnchor] = useState(() => salonDate())

  const from = view === 'day' ? anchor : startOfWeek(anchor)
  const to = view === 'day' ? anchor : addDays(from, 6)
  const stepDays = view === 'day' ? 1 : 7

  // Backend frizeru vraća samo njegove termine.
  const appointments = useAppointments({ from, to, pageSize: 200 }, { enabled: barber.isSuccess })

  if (barber.isPending) return <FullPageSpinner />
  if (barber.isError)
    return <LoadError error={barber.error} onRetry={() => void barber.refetch()} />

  const rangeLabel =
    view === 'day'
      ? formatDate(anchor)
      : `${formatDate(from, 'd. MMMM')} – ${formatDate(to, 'd. MMMM')}`

  return (
    <div className="grid max-w-4xl gap-10">
      <div className="grid gap-6">
        <PageHeader title="Raspored" intro={`${barber.data.firstName}, ovo su Vaši termini.`} />

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Prikaz"
            className="flex rounded-control border border-chrome p-0.5"
          >
            {VIEWS.map((v) => (
              <button
                key={v.view}
                type="button"
                aria-pressed={view === v.view}
                onClick={() => setView(v.view)}
                className={cn(
                  'rounded-[4px] px-3 py-1.5 text-sm font-medium transition-colors',
                  view === v.view ? 'bg-accent text-accent-ink' : 'text-ink-muted hover:text-ink',
                )}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="secondary"
              size="icon"
              aria-label={view === 'day' ? 'Prethodni dan' : 'Prethodna nedelja'}
              onClick={() => setAnchor(addDays(anchor, -stepDays))}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="h-10"
              onClick={() => setAnchor(salonDate())}
            >
              Danas
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label={view === 'day' ? 'Sledeći dan' : 'Sledeća nedelja'}
              onClick={() => setAnchor(addDays(anchor, stepDays))}
            >
              <ChevronRight />
            </Button>
          </div>

          <p className="font-medium" aria-live="polite">
            {rangeLabel}
          </p>
        </div>

        {appointments.isPending ? (
          <FullPageSpinner />
        ) : appointments.isError ? (
          <LoadError error={appointments.error} onRetry={() => void appointments.refetch()} />
        ) : appointments.data.items.length === 0 ? (
          <EmptyState
            title={view === 'day' ? 'Nema termina za ovaj dan' : 'Nema termina u ovoj nedelji'}
          />
        ) : (
          <StaffAppointmentList appointments={appointments.data.items} />
        )}
      </div>

      <section aria-labelledby="time-off-title" className="grid max-w-2xl gap-4">
        <div className="grid gap-1">
          <h2 id="time-off-title" className="text-4xl font-bold">
            Odsustva
          </h2>
          <p className="text-ink-muted">
            Godišnji odmor, bolovanje ili pauza. U tom periodu klijenti ne mogu da zakažu termin kod
            Vas.
          </p>
        </div>
        <TimeOffSection barberId={barber.data.id} />
      </section>
    </div>
  )
}
