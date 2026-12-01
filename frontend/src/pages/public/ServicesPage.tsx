import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { FullPageSpinner } from '@/components/ui/spinner'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { useServices } from '@/features/services/api'
import { formatDuration, formatPrice } from '@/lib/datetime'

export function ServicesPage() {
  const services = useServices()

  return (
    <div className="grid max-w-3xl gap-8">
      <PageHeader title="Usluge i cene" intro="Izaberite uslugu i zakažite termin za par koraka." />

      {services.isPending ? (
        <FullPageSpinner />
      ) : services.isError ? (
        <LoadError error={services.error} onRetry={() => void services.refetch()} />
      ) : services.data.length === 0 ? (
        <EmptyState title="Usluge još nisu objavljene">
          Pozovite salon za više informacija.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-chrome border-y border-chrome">
          {services.data.map((service) => (
            <li
              key={service.id}
              className="grid gap-3 py-5 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <div className="grid gap-1">
                <h2 className="text-2xl font-bold">{service.name}</h2>
                {service.description && <p className="text-ink-muted">{service.description}</p>}
                <p className="text-[0.9375rem]">
                  <span className="font-semibold tabular-nums">{formatPrice(service.price)}</span>
                  <span className="text-ink-muted">
                    {' '}
                    · {formatDuration(service.durationMinutes)}
                  </span>
                </p>
              </div>
              <Button variant="secondary" asChild className="w-fit">
                <Link to={`/zakazi?usluga=${service.id}`} aria-label={`Zakažite: ${service.name}`}>
                  Zakažite
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
