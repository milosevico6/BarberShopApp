import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FullPageSpinner } from '@/components/ui/spinner'
import { useSalon } from '@/features/salon/api'
import { WeeklyHours } from '@/features/salon/components/WeeklyHours'
import { describeOpenStatus, getOpenStatus } from '@/features/salon/hours'
import { salonNow } from '@/lib/datetime'
import { cn } from '@/lib/utils'

/** Trenutno vreme u zoni salona, osvežava se svakog minuta. */
function useSalonClock(timeZone: string | undefined) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return salonNow(now, timeZone)
}

export function HomePage() {
  const { data: salon, isPending, isError, refetch } = useSalon()
  const clock = useSalonClock(salon?.timeZone)

  if (isPending) return <FullPageSpinner />

  if (isError) {
    return (
      <Alert>
        Podaci o salonu trenutno nisu dostupni.{' '}
        <button className="font-medium underline" onClick={() => void refetch()}>
          Pokušajte ponovo
        </button>
      </Alert>
    )
  }

  const status = getOpenStatus(salon.workingHours, clock)
  const isOpen = status.kind === 'open'

  return (
    <div className="grid gap-14 sm:gap-20">
      <section aria-labelledby="salon-name" className="grid gap-6">
        <h1 id="salon-name" className="text-sign font-extrabold">
          {salon.name}
        </h1>

        {salon.description && (
          <p className="max-w-[56ch] text-lg leading-relaxed text-ink-muted">{salon.description}</p>
        )}

        <p className="flex items-center gap-2.5 font-medium">
          <span
            aria-hidden="true"
            className={cn('size-2.5 rounded-full', isOpen ? 'bg-accent' : 'bg-ink-muted')}
          />
          {describeOpenStatus(status)}
        </p>

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/zakazi">Zakažite termin</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link to="/usluge">Usluge i cene</Link>
          </Button>
        </div>

        <address className="grid gap-0.5 text-[0.9375rem] text-ink-muted not-italic">
          <span>{salon.address}</span>
          <a className="w-fit hover:text-ink" href={`tel:${salon.phone.replace(/\s/g, '')}`}>
            {salon.phone}
          </a>
        </address>
      </section>

      <section aria-labelledby="hours-title" className="grid max-w-3xl gap-5">
        <div className="grid gap-1">
          <h2 id="hours-title" className="text-4xl font-bold">
            Radno vreme
          </h2>
          <p className="text-ink-muted">
            Termini počinju na svakih {salon.settings.slotIntervalMinutes} minuta i mogu se zakazati
            do {salon.settings.maxBookingDaysAhead} dana unapred.
          </p>
        </div>
        <WeeklyHours
          hours={salon.workingHours}
          today={clock.day}
          nowMinutes={clock.minutes}
          slotMinutes={salon.settings.slotIntervalMinutes}
        />
      </section>
    </div>
  )
}
