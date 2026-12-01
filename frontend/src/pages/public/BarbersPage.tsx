import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { FullPageSpinner } from '@/components/ui/spinner'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { barberName, useBarbers, type Barber } from '@/features/barbers/api'
import { useServices } from '@/features/services/api'

export function BarberAvatar({ barber, className }: { barber: Barber; className?: string }) {
  return barber.photoUrl ? (
    <img
      src={barber.photoUrl}
      alt=""
      loading="lazy"
      className={`size-16 rounded-full border border-chrome object-cover ${className ?? ''}`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`grid size-16 place-items-center rounded-full border border-chrome bg-foam font-sign text-2xl font-bold ${className ?? ''}`}
    >
      {barber.firstName.charAt(0)}
      {barber.lastName.charAt(0)}
    </span>
  )
}

export function BarbersPage() {
  const barbers = useBarbers()
  const services = useServices()

  const serviceNames = (barber: Barber) =>
    (services.data ?? [])
      .filter((s) => barber.serviceIds.includes(s.id))
      .map((s) => s.name)
      .join(' · ')

  return (
    <div className="grid gap-8">
      <PageHeader title="Frizeri" intro="Zakažite kod frizera po izboru ili kod prvog slobodnog." />

      {barbers.isPending ? (
        <FullPageSpinner />
      ) : barbers.isError ? (
        <LoadError error={barbers.error} onRetry={() => void barbers.refetch()} />
      ) : barbers.data.length === 0 ? (
        <EmptyState title="Frizeri još nisu objavljeni">
          Pozovite salon za više informacija.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {barbers.data.map((barber) => (
            <li
              key={barber.id}
              className="grid content-start gap-4 rounded-panel border border-chrome bg-surface p-5"
            >
              <div className="flex items-center gap-4">
                <BarberAvatar barber={barber} />
                <h2 className="text-3xl leading-none font-bold">{barberName(barber)}</h2>
              </div>
              {barber.bio && <p className="text-ink-muted">{barber.bio}</p>}
              {serviceNames(barber) && <p className="text-sm">{serviceNames(barber)}</p>}
              <Button variant="secondary" asChild className="mt-auto w-fit">
                <Link
                  to={`/zakazi?frizer=${barber.id}`}
                  aria-label={`Zakažite termin: ${barberName(barber)}`}
                >
                  Zakažite termin
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
