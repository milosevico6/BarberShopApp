import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { barberName } from '@/features/barbers/api'
import { formatDate, formatDuration, formatPrice, formatTime, salonDate } from '@/lib/datetime'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { isActive, useFinishAppointment, type Appointment } from '../api'
import { CancelDialog } from './CancelDialog'
import { StatusBadge } from './StatusBadge'

/** Termini grupisani po danu, sa akcijama za frizera/admina (završen, nije došao, otkaži). */
export function StaffAppointmentList({
  appointments,
  showBarber = false,
}: {
  appointments: Appointment[]
  showBarber?: boolean
}) {
  const finish = useFinishAppointment()
  const [toCancel, setToCancel] = useState<Appointment | null>(null)

  const byDay = new Map<string, Appointment[]>()
  for (const appointment of appointments) {
    const day = salonDate(appointment.startsAt)
    byDay.set(day, [...(byDay.get(day) ?? []), appointment])
  }

  const onFinish = (appointment: Appointment, outcome: 'complete' | 'no-show') =>
    finish.mutate(
      { id: appointment.id, outcome },
      {
        onSuccess: () =>
          toast(
            outcome === 'complete'
              ? 'Termin je označen kao završen.'
              : 'Označeno: klijent nije došao.',
          ),
        onError: (error) => toast(errorMessage(error), 'error'),
      },
    )

  return (
    <div className="grid gap-8">
      {[...byDay.entries()].map(([day, items]) => (
        <section key={day} aria-label={formatDate(day)} className="grid gap-2">
          <h2 className="text-2xl font-bold">
            {formatDate(day)}{' '}
            <span className="font-sans text-sm font-normal text-ink-muted">
              {items.filter(isActive).length} aktivnih
            </span>
          </h2>
          <ul className="divide-y divide-chrome border-y border-chrome">
            {items.map((a) => {
              const active = isActive(a)
              const started = new Date(a.startsAt).getTime() <= Date.now()
              return (
                <li
                  key={a.id}
                  className={cn(
                    'grid gap-3 py-4 sm:grid-cols-[5.5rem_1fr_auto]',
                    !active && 'opacity-70',
                  )}
                >
                  <p className="font-sign text-2xl leading-none font-bold tabular-nums">
                    {formatTime(a.startsAt)}
                    <span className="block pt-1 font-sans text-xs font-normal text-ink-muted">
                      do {formatTime(a.endsAt)}
                    </span>
                  </p>

                  <div className="grid gap-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {a.client.firstName} {a.client.lastName}
                      <StatusBadge status={a.status} />
                    </p>
                    <p className="text-[0.9375rem] text-ink-muted">
                      {a.service.name} · {formatDuration(a.service.durationMinutes)} ·{' '}
                      {formatPrice(a.service.price)}
                      {showBarber && <> · {barberName(a.barber)}</>}
                    </p>
                    <a
                      className="w-fit text-[0.9375rem] text-accent hover:underline"
                      href={`tel:${a.client.phone.replace(/\s/g, '')}`}
                    >
                      {a.client.phone}
                    </a>
                    {a.note && <p className="text-sm">Napomena: {a.note}</p>}
                    {a.cancellationReason && (
                      <p className="text-sm text-ink-muted">
                        Razlog otkazivanja: {a.cancellationReason}
                      </p>
                    )}
                  </div>

                  {active && (
                    <div className="flex flex-wrap items-start gap-2 sm:justify-end">
                      {started && (
                        <>
                          <Button
                            size="sm"
                            disabled={finish.isPending}
                            onClick={() => onFinish(a, 'complete')}
                          >
                            Završen
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={finish.isPending}
                            onClick={() => onFinish(a, 'no-show')}
                          >
                            Nije došao
                          </Button>
                        </>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setToCancel(a)}>
                        Otkaži
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <CancelDialog appointment={toCancel} onClose={() => setToCancel(null)} />
    </div>
  )
}
