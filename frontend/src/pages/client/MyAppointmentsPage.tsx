import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { FullPageSpinner } from '@/components/ui/spinner'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { isActive, useMyAppointments, type Appointment } from '@/features/appointments/api'
import { CancelDialog } from '@/features/appointments/components/CancelDialog'
import { StatusBadge } from '@/features/appointments/components/StatusBadge'
import { barberName } from '@/features/barbers/api'
import { useSalon } from '@/features/salon/api'
import { formatDayLong, formatPrice, formatTime } from '@/lib/datetime'
import { cn } from '@/lib/utils'

type Scope = 'upcoming' | 'past'

const TABS: { scope: Scope; label: string }[] = [
  { scope: 'upcoming', label: 'Predstojeći' },
  { scope: 'past', label: 'Prošli' },
]

export function MyAppointmentsPage() {
  const [scope, setScope] = useState<Scope>('upcoming')
  const appointments = useMyAppointments(scope)
  const { data: salon } = useSalon()
  const [toCancel, setToCancel] = useState<Appointment | null>(null)

  const deadlineHours = salon?.settings.cancellationDeadlineHours ?? 0
  const canCancel = (a: Appointment) =>
    isActive(a) && new Date(a.startsAt).getTime() - Date.now() >= deadlineHours * 3_600_000

  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader
        title="Moji termini"
        actions={
          <Button asChild>
            <Link to="/zakazi">Zakažite termin</Link>
          </Button>
        }
      />

      <div role="group" aria-label="Prikaz termina" className="flex gap-1 border-b border-chrome">
        {TABS.map((tab) => (
          <button
            key={tab.scope}
            type="button"
            aria-pressed={scope === tab.scope}
            onClick={() => setScope(tab.scope)}
            className={cn(
              '-mb-px border-b-2 px-4 py-2.5 font-medium transition-colors',
              scope === tab.scope
                ? 'border-accent text-ink'
                : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {appointments.isPending ? (
        <FullPageSpinner />
      ) : appointments.isError ? (
        <LoadError error={appointments.error} onRetry={() => void appointments.refetch()} />
      ) : appointments.data.length === 0 ? (
        <EmptyState
          title={scope === 'upcoming' ? 'Nemate zakazanih termina' : 'Još nemate prošlih termina'}
        >
          {scope === 'upcoming' && (
            <Link className="font-medium text-accent hover:underline" to="/zakazi">
              Zakažite prvi termin
            </Link>
          )}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-chrome border-y border-chrome">
          {appointments.data.map((a) => (
            <li key={a.id} className="grid gap-3 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="grid gap-1">
                <p className="flex flex-wrap items-center gap-2.5">
                  <span className="font-sign text-2xl font-bold">
                    {formatDayLong(a.startsAt)} u {formatTime(a.startsAt)}
                  </span>
                  <StatusBadge status={a.status} />
                </p>
                <p className="text-ink-muted">
                  {a.service.name} · {barberName(a.barber)} · {formatPrice(a.service.price)}
                </p>
                {a.note && <p className="text-sm">Napomena: {a.note}</p>}
                {a.cancellationReason && (
                  <p className="text-sm text-ink-muted">
                    Razlog otkazivanja: {a.cancellationReason}
                  </p>
                )}
              </div>

              {scope === 'upcoming' &&
                (canCancel(a) ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setToCancel(a)}
                    className="w-fit"
                  >
                    Otkažite
                  </Button>
                ) : (
                  salon && (
                    <p className="max-w-56 text-sm text-ink-muted">
                      Rok za online otkazivanje je prošao. Pozovite{' '}
                      <a
                        className="text-accent hover:underline"
                        href={`tel:${salon.phone.replace(/\s/g, '')}`}
                      >
                        {salon.phone}
                      </a>
                    </p>
                  )
                ))}
            </li>
          ))}
        </ul>
      )}

      <CancelDialog appointment={toCancel} onClose={() => setToCancel(null)} />
    </div>
  )
}
