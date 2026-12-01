import { Check } from 'lucide-react'
import { useCallback, useState, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, Textarea } from '@/components/ui/fields'
import { FullPageSpinner } from '@/components/ui/spinner'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { useCreateAppointment, type Appointment } from '@/features/appointments/api'
import { useAuthStore } from '@/features/auth/store'
import { barberName, useBarbers } from '@/features/barbers/api'
import { SlotPicker } from '@/features/booking/components/SlotPicker'
import { useSalon } from '@/features/salon/api'
import { useServices } from '@/features/services/api'
import { formatDayLong, formatDuration, formatPrice, formatTime } from '@/lib/datetime'
import { errorMessage } from '@/lib/errors'
import { ApiError } from '@/lib/http'
import { cn } from '@/lib/utils'

/** Vrednost parametra ?frizer= kada klijent ne bira frizera. */
const ANY_BARBER = 'bilo-koji'

const optionClass =
  'flex w-full items-center justify-between gap-4 rounded-control border border-chrome bg-surface px-4 py-3 text-left transition-colors hover:border-accent'

/** Jedan korak: završen prikazuje sažetak i "Promenite", trenutni sadržaj, budući samo naslov. */
function Step({
  number,
  title,
  state,
  summary,
  onEdit,
  children,
}: {
  number: number
  title: string
  state: 'done' | 'current' | 'upcoming'
  summary?: ReactNode
  onEdit?: () => void
  children?: ReactNode
}) {
  return (
    <li
      className="grid gap-4 border-t border-chrome py-5"
      aria-current={state === 'current' ? 'step' : undefined}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold',
            state === 'done' && 'border-accent bg-accent text-accent-ink',
            state === 'current' && 'border-ink text-ink',
            state === 'upcoming' && 'border-chrome text-ink-muted',
          )}
        >
          {state === 'done' ? <Check className="size-4" /> : number}
        </span>
        <h2 className={cn('text-2xl font-bold', state === 'upcoming' && 'text-ink-muted')}>
          {title}
        </h2>
        {state === 'done' && (
          <>
            <p className="ml-auto text-right text-[0.9375rem]">{summary}</p>
            <Button variant="link" size="sm" onClick={onEdit} aria-label={`Promenite: ${title}`}>
              Promenite
            </Button>
          </>
        )}
      </div>
      {state === 'current' && children}
    </li>
  )
}

export function BookingPage() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const authStatus = useAuthStore((s) => s.status)

  const salon = useSalon()
  const services = useServices()
  const barbers = useBarbers()
  const create = useCreateAppointment()

  const [note, setNote] = useState('')
  const [booked, setBooked] = useState<Appointment | null>(null)

  const update = useCallback(
    (changes: Record<string, string | null>) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null) next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  const onDateChange = useCallback((date: string) => update({ datum: date, vreme: null }), [update])

  if (salon.isPending || services.isPending || barbers.isPending) return <FullPageSpinner />
  if (salon.isError) return <LoadError error={salon.error} onRetry={() => void salon.refetch()} />
  if (services.isError)
    return <LoadError error={services.error} onRetry={() => void services.refetch()} />
  if (barbers.isError)
    return <LoadError error={barbers.error} onRetry={() => void barbers.refetch()} />

  // --- Stanje čarobnjaka je u adresi, pa preživljava prijavu i osvežavanje strane ---
  const barberParam = params.get('frizer')
  const requestedBarber = barbers.data.find((b) => b.id === barberParam)
  const service = services.data.find((s) => s.id === params.get('usluga'))

  const barberFits =
    requestedBarber && (!service || requestedBarber.serviceIds.includes(service.id))
  const barber = barberFits ? requestedBarber : undefined
  const anyBarber = barberParam === ANY_BARBER
  const barberChosen = anyBarber || barber !== undefined

  const date = params.get('datum') ?? undefined
  const startsAt = params.get('vreme') ?? undefined

  const step = !service ? 1 : !barberChosen ? 2 : !startsAt ? 3 : 4
  const stateOf = (n: number) => (n < step ? 'done' : n === step ? 'current' : 'upcoming')

  const offeredServices = barber
    ? services.data.filter((s) => barber.serviceIds.includes(s.id))
    : services.data
  const offeredBarbers = service
    ? barbers.data.filter((b) => b.serviceIds.includes(service.id))
    : barbers.data

  // --- Uspešno zakazano ---------------------------------------------------
  if (booked) {
    return (
      <div className="grid max-w-xl gap-6">
        <PageHeader title="Termin je zakazan" />
        <div className="grid gap-1 rounded-panel border border-accent bg-foam p-5" role="status">
          <p className="font-sign text-3xl font-bold">
            {formatDayLong(booked.startsAt)} u {formatTime(booked.startsAt)}
          </p>
          <p>
            {booked.service.name} · {barberName(booked.barber)} ·{' '}
            {formatPrice(booked.service.price)}
          </p>
          <p className="pt-2 text-sm text-ink-muted">
            Termin možete otkazati najkasnije {salon.data.settings.cancellationDeadlineHours} h pre
            početka. {salon.data.address}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/moji-termini">Moji termini</Link>
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setBooked(null)
              setNote('')
              setParams({}, { replace: true })
            }}
          >
            Zakažite još jedan
          </Button>
        </div>
      </div>
    )
  }

  const confirm = () => {
    if (!service || !startsAt) return
    create.mutate(
      { serviceId: service.id, barberId: barber?.id ?? null, startsAt, note: note.trim() || null },
      {
        onSuccess: setBooked,
        // Slot je u međuvremenu zauzet → vraćamo na izbor termina (lista je već osvežena).
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'slot-taken') update({ vreme: null })
        },
      },
    )
  }

  const loginHref = `/prijava?next=${encodeURIComponent(location.pathname + location.search)}`

  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title="Zakazivanje" intro="Četiri kratka koraka. Termin je odmah potvrđen." />

      {create.isError && <Alert>{errorMessage(create.error)}</Alert>}

      <ol className="border-b border-chrome">
        <Step
          number={1}
          title="Usluga"
          state={stateOf(1)}
          summary={service && `${service.name} · ${formatPrice(service.price)}`}
          onEdit={() => update({ usluga: null, datum: null, vreme: null })}
        >
          {offeredServices.length === 0 ? (
            <EmptyState title="Trenutno nema usluga za zakazivanje">Pozovite salon.</EmptyState>
          ) : (
            <ul className="grid gap-2">
              {offeredServices.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={optionClass}
                    onClick={() => update({ usluga: s.id })}
                  >
                    <span className="grid gap-0.5">
                      <span className="font-medium">{s.name}</span>
                      {s.description && (
                        <span className="text-sm text-ink-muted">{s.description}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right text-[0.9375rem]">
                      <span className="block font-semibold tabular-nums">
                        {formatPrice(s.price)}
                      </span>
                      <span className="text-ink-muted">{formatDuration(s.durationMinutes)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Step>

        <Step
          number={2}
          title="Frizer"
          state={stateOf(2)}
          summary={barber ? barberName(barber) : 'Bilo koji frizer'}
          onEdit={() => update({ frizer: null, datum: null, vreme: null })}
        >
          {offeredBarbers.length === 0 ? (
            <EmptyState title="Nijedan frizer trenutno ne radi ovu uslugu">
              Izaberite drugu uslugu ili pozovite salon.
            </EmptyState>
          ) : (
            <ul className="grid gap-2">
              <li>
                <button
                  type="button"
                  className={optionClass}
                  onClick={() => update({ frizer: ANY_BARBER })}
                >
                  <span className="grid gap-0.5">
                    <span className="font-medium">Bilo koji frizer</span>
                    <span className="text-sm text-ink-muted">Najviše slobodnih termina</span>
                  </span>
                </button>
              </li>
              {offeredBarbers.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    className={optionClass}
                    onClick={() => update({ frizer: b.id })}
                  >
                    <span className="grid gap-0.5">
                      <span className="font-medium">{barberName(b)}</span>
                      {b.bio && (
                        <span className="line-clamp-2 text-sm text-ink-muted">{b.bio}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Step>

        <Step
          number={3}
          title="Datum i vreme"
          state={stateOf(3)}
          summary={startsAt && `${formatDayLong(startsAt)} u ${formatTime(startsAt)}`}
          onEdit={() => update({ vreme: null })}
        >
          {service && (
            <SlotPicker
              serviceId={service.id}
              barberId={barber?.id ?? null}
              maxDaysAhead={salon.data.settings.maxBookingDaysAhead}
              date={date}
              onDateChange={onDateChange}
              selected={startsAt}
              onSelect={(value) => update({ vreme: value })}
            />
          )}
        </Step>

        <Step number={4} title="Potvrda" state={stateOf(4)}>
          {service && startsAt && (
            <div className="grid gap-5">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[0.9375rem]">
                <dt className="text-ink-muted">Usluga</dt>
                <dd>
                  {service.name} ({formatDuration(service.durationMinutes)})
                </dd>
                <dt className="text-ink-muted">Frizer</dt>
                <dd>{barber ? barberName(barber) : 'Bilo koji slobodan frizer'}</dd>
                <dt className="text-ink-muted">Termin</dt>
                <dd>
                  {formatDayLong(startsAt)} u {formatTime(startsAt)}
                </dd>
                <dt className="text-ink-muted">Cena</dt>
                <dd className="font-semibold tabular-nums">{formatPrice(service.price)}</dd>
              </dl>

              {authStatus === 'unknown' ? null : !user ? (
                <div className="grid gap-3">
                  <p className="text-ink-muted">
                    Za potvrdu je potreban nalog. Izabrani termin ostaje sačuvan dok se prijavite.
                  </p>
                  <Button asChild className="w-fit">
                    <Link to={loginHref}>Prijavite se i potvrdite</Link>
                  </Button>
                </div>
              ) : user.role !== 'Client' ? (
                <Alert>
                  Online zakazivanje je namenjeno klijentima.{' '}
                  {user.role === 'Admin' && (
                    <Link className="font-medium underline" to="/admin/termini">
                      Zakažite za klijenta iz pregleda termina
                    </Link>
                  )}
                </Alert>
              ) : (
                <>
                  <Field label="Napomena za frizera (opciono)">
                    {(props) => (
                      <Textarea
                        {...props}
                        value={note}
                        maxLength={500}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    )}
                  </Field>
                  <Button onClick={confirm} disabled={create.isPending} className="w-fit">
                    {create.isPending ? 'Zakazivanje…' : 'Potvrdite termin'}
                  </Button>
                </>
              )}
            </div>
          )}
        </Step>
      </ol>
    </div>
  )
}
