import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  WeeklyHoursEditor,
  toWeek,
  validateWeek,
  type DayHours,
} from '@/components/WeeklyHoursEditor'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, Textarea } from '@/components/ui/fields'
import { FormField } from '@/components/ui/form-field'
import { FullPageSpinner, Spinner } from '@/components/ui/spinner'
import { Badge, EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { registerSchema } from '@/features/auth/schemas'
import { applyServerErrors } from '@/features/auth/serverErrors'
import {
  barberName,
  useBarbers,
  useCreateBarber,
  useUpdateBarber,
  useUpdateWorkingHours,
  useWorkingHours,
  type Barber,
  type WorkingHours,
} from '@/features/barbers/api'
import { TimeOffSection } from '@/features/barbers/components/TimeOffSection'
import { useServices } from '@/features/services/api'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'

const baseSchema = registerSchema.pick({ firstName: true, lastName: true, phone: true }).extend({
  bio: z.string().trim().max(1000, 'Opis može imati najviše 1000 karaktera.'),
  photoUrl: z.string().trim().max(500, 'Adresa slike može imati najviše 500 karaktera.'),
})
/** Novi frizer dobija i nalog za prijavu. */
const createSchema = baseSchema.extend(registerSchema.pick({ email: true, password: true }).shape)
const editSchema = baseSchema.extend({ email: z.string(), password: z.string() })
type BarberValues = z.infer<typeof createSchema>

function BarberForm({ barber, onDone }: { barber: Barber | null; onDone: () => void }) {
  const services = useServices({ includeInactive: true })
  const create = useCreateBarber()
  const update = useUpdateBarber()
  const isPending = create.isPending || update.isPending

  const [serviceIds, setServiceIds] = useState<string[]>(barber?.serviceIds ?? [])
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<BarberValues>({
    resolver: zodResolver(barber ? editSchema : createSchema),
    defaultValues: {
      firstName: barber?.firstName ?? '',
      lastName: barber?.lastName ?? '',
      phone: barber?.phone ?? '',
      bio: barber?.bio ?? '',
      photoUrl: barber?.photoUrl ?? '',
      email: barber?.email ?? '',
      password: '',
    },
  })

  const onSubmit = handleSubmit(({ email, password, ...values }) => {
    setFormError(null)
    const shared = {
      ...values,
      bio: values.bio || null,
      photoUrl: values.photoUrl || null,
      serviceIds,
    }
    const handlers = {
      onSuccess: () => {
        toast('Frizer je sačuvan.')
        onDone()
      },
      onError: (error: unknown) =>
        setFormError(
          applyServerErrors(error, setError, [
            'firstName',
            'lastName',
            'phone',
            'email',
            'password',
            'bio',
            'photoUrl',
          ]),
        ),
    }

    if (barber) update.mutate({ ...shared, id: barber.id, isActive: barber.isActive }, handlers)
    else create.mutate({ ...shared, email, password }, handlers)
  })

  const toggleService = (id: string, checked: boolean) =>
    setServiceIds((current) => (checked ? [...current, id] : current.filter((s) => s !== id)))

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {formError && <Alert>{formError}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Ime" error={errors.firstName?.message} {...register('firstName')} />
        <FormField label="Prezime" error={errors.lastName?.message} {...register('lastName')} />
      </div>
      <FormField
        label="Telefon"
        type="tel"
        inputMode="tel"
        error={errors.phone?.message}
        {...register('phone')}
      />

      {!barber && (
        <>
          <FormField
            label="Email (za prijavu)"
            type="email"
            inputMode="email"
            autoComplete="off"
            error={errors.email?.message}
            {...register('email')}
          />
          <FormField
            label="Početna lozinka"
            type="password"
            autoComplete="new-password"
            hint="Najmanje 8 karaktera, bar jedno slovo i jedna cifra."
            error={errors.password?.message}
            {...register('password')}
          />
        </>
      )}

      <Field label="Kratak opis (opciono)" error={errors.bio?.message}>
        {(props) => <Textarea {...props} {...register('bio')} />}
      </Field>
      <FormField
        label="Adresa slike (opciono)"
        type="url"
        placeholder="https://…"
        error={errors.photoUrl?.message}
        {...register('photoUrl')}
      />

      <fieldset className="grid gap-1">
        <legend className="pb-1 text-sm font-medium">Usluge koje radi</legend>
        {services.data?.map((service) => (
          <Checkbox
            key={service.id}
            label={service.isActive ? service.name : `${service.name} (nije u ponudi)`}
            checked={serviceIds.includes(service.id)}
            onChange={(e) => toggleService(service.id, e.target.checked)}
          />
        ))}
        {serviceIds.length === 0 && (
          <p className="text-sm text-ink-muted">Bez usluga se kod frizera ne može zakazati.</p>
        )}
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Odustanite
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Čuvanje…' : 'Sačuvajte frizera'}
        </Button>
      </div>
    </form>
  )
}

function HoursForm({
  barber,
  initial,
  onDone,
}: {
  barber: Barber
  initial: WorkingHours[]
  onDone: () => void
}) {
  const update = useUpdateWorkingHours(barber.id)
  const [week, setWeek] = useState<DayHours[]>(() =>
    toWeek(initial.map((h) => ({ ...h, enabled: h.isWorking }))),
  )
  const [formError, setFormError] = useState<string | null>(null)

  const save = () => {
    const invalid = validateWeek(week)
    setFormError(invalid)
    if (invalid) return

    update.mutate(
      week.map((d) => ({
        dayOfWeek: d.dayOfWeek,
        isWorking: d.enabled,
        startTime: d.enabled ? d.startTime : '00:00',
        endTime: d.enabled ? d.endTime : '00:00',
      })),
      {
        onSuccess: () => {
          toast('Radno vreme je sačuvano.')
          onDone()
        },
        onError: (error) => setFormError(errorMessage(error)),
      },
    )
  }

  return (
    <div className="grid gap-5">
      {formError && <Alert>{formError}</Alert>}
      <WeeklyHoursEditor value={week} onChange={setWeek} enabledLabel="Radi" />
      <p className="text-sm text-ink-muted">
        Termini su mogući samo u preseku sa radnim vremenom salona. Postojeći termini se ne menjaju.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Odustanite
        </Button>
        <Button onClick={save} disabled={update.isPending}>
          {update.isPending ? 'Čuvanje…' : 'Sačuvajte radno vreme'}
        </Button>
      </div>
    </div>
  )
}

function HoursDialogBody({ barber, onDone }: { barber: Barber; onDone: () => void }) {
  const hours = useWorkingHours(barber.id)
  if (hours.isPending) return <Spinner />
  if (hours.isError) return <LoadError error={hours.error} onRetry={() => void hours.refetch()} />
  return <HoursForm barber={barber} initial={hours.data} onDone={onDone} />
}

type Panel =
  { kind: 'form'; barber: Barber | null } | { kind: 'hours' | 'time-off'; barber: Barber }

export function AdminBarbersPage() {
  const barbers = useBarbers({ includeInactive: true })
  const services = useServices({ includeInactive: true })
  const update = useUpdateBarber()
  const [panel, setPanel] = useState<Panel | null>(null)
  const close = () => setPanel(null)

  const setActive = (barber: Barber, isActive: boolean) =>
    update.mutate(
      {
        id: barber.id,
        firstName: barber.firstName,
        lastName: barber.lastName,
        phone: barber.phone ?? '',
        bio: barber.bio,
        photoUrl: barber.photoUrl,
        serviceIds: barber.serviceIds,
        isActive,
      },
      {
        onSuccess: () => toast(isActive ? 'Frizer je ponovo aktivan.' : 'Frizer je deaktiviran.'),
        onError: (error) => toast(errorMessage(error), 'error'),
      },
    )

  const serviceNames = (barber: Barber) =>
    (services.data ?? [])
      .filter((s) => barber.serviceIds.includes(s.id))
      .map((s) => s.name)
      .join(' · ')

  return (
    <div className="grid max-w-5xl gap-8">
      <PageHeader
        title="Frizeri"
        intro="Deaktiviran frizer ne može da se prijavi niti da se kod njega zakaže; istorija termina ostaje."
        actions={
          <Button onClick={() => setPanel({ kind: 'form', barber: null })}>Dodajte frizera</Button>
        }
      />

      {barbers.isPending ? (
        <FullPageSpinner />
      ) : barbers.isError ? (
        <LoadError error={barbers.error} onRetry={() => void barbers.refetch()} />
      ) : barbers.data.length === 0 ? (
        <EmptyState title="Još nema frizera">
          Dodajte prvog frizera i izaberite usluge koje radi.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-chrome border-y border-chrome">
          {barbers.data.map((barber) => (
            <li key={barber.id} className="grid gap-3 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="grid gap-0.5">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {barberName(barber)}
                  {!barber.isActive && <Badge>Deaktiviran</Badge>}
                </p>
                <p className="text-[0.9375rem] text-ink-muted">
                  {barber.email} · {barber.phone}
                </p>
                <p className="text-sm">{serviceNames(barber) || 'Nema dodeljenih usluga'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPanel({ kind: 'form', barber })}
                >
                  Izmenite
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPanel({ kind: 'hours', barber })}
                >
                  Radno vreme
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPanel({ kind: 'time-off', barber })}
                >
                  Odsustva
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={update.isPending}
                  onClick={() => setActive(barber, !barber.isActive)}
                >
                  {barber.isActive ? 'Deaktivirajte' : 'Aktivirajte'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={panel?.kind === 'form'}
        onClose={close}
        title={panel?.barber ? 'Izmena frizera' : 'Novi frizer'}
      >
        {panel?.kind === 'form' && <BarberForm barber={panel.barber} onDone={close} />}
      </Dialog>

      <Dialog
        open={panel?.kind === 'hours'}
        onClose={close}
        title="Radno vreme"
        description={panel?.barber ? barberName(panel.barber) : undefined}
        className="max-w-2xl"
      >
        {panel?.kind === 'hours' && <HoursDialogBody barber={panel.barber} onDone={close} />}
      </Dialog>

      <Dialog
        open={panel?.kind === 'time-off'}
        onClose={close}
        title="Odsustva"
        description={panel?.barber ? barberName(panel.barber) : undefined}
        className="max-w-2xl"
      >
        {panel?.kind === 'time-off' && <TimeOffSection barberId={panel.barber.id} />}
      </Dialog>
    </div>
  )
}
