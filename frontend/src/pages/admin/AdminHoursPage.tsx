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
import { Field, Select, Textarea } from '@/components/ui/fields'
import { FormField } from '@/components/ui/form-field'
import { FullPageSpinner, Spinner } from '@/components/ui/spinner'
import { LoadError, PageHeader } from '@/components/ui/states'
import { registerSchema } from '@/features/auth/schemas'
import { applyServerErrors } from '@/features/auth/serverErrors'
import {
  useAddClosedDay,
  useClosedDays,
  useRemoveClosedDay,
  useSalon,
  useUpdateSalon,
} from '@/features/salon/api'
import type { Salon } from '@/features/salon/types'
import { formatDate, salonDate } from '@/lib/datetime'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'

const SLOT_INTERVALS = [5, 10, 15, 20, 30, 60]

const wholeNumber = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label}: unesite broj.` })
    .int(`${label}: unesite ceo broj.`)
    .min(min, `${label}: najmanje ${min}.`)
    .max(max, `${label}: najviše ${max}.`)

// Ista pravila kao UpdateSalonRequestValidator na backendu.
const salonSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Naziv je obavezan.')
    .max(150, 'Naziv može imati najviše 150 karaktera.'),
  address: z
    .string()
    .trim()
    .min(1, 'Adresa je obavezna.')
    .max(250, 'Adresa može imati najviše 250 karaktera.'),
  phone: registerSchema.shape.phone,
  email: registerSchema.shape.email,
  description: z.string().trim().max(2000, 'Opis može imati najviše 2000 karaktera.'),
  settings: z.object({
    slotIntervalMinutes: z.number(),
    minBookingNoticeMinutes: wholeNumber('Najkraći rok', 0, 10080),
    maxBookingDaysAhead: wholeNumber('Dana unapred', 1, 365),
    cancellationDeadlineHours: wholeNumber('Rok za otkazivanje', 0, 168),
    maxActiveAppointmentsPerClient: wholeNumber('Termina po klijentu', 1, 50),
  }),
})
type SalonValues = z.infer<typeof salonSchema>

function SalonForm({ salon }: { salon: Salon }) {
  const update = useUpdateSalon()
  const [week, setWeek] = useState<DayHours[]>(() =>
    toWeek(salon.workingHours.map((h) => ({ ...h, enabled: h.isOpen }))),
  )
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SalonValues>({
    resolver: zodResolver(salonSchema),
    defaultValues: {
      name: salon.name,
      address: salon.address,
      phone: salon.phone,
      email: salon.email,
      description: salon.description ?? '',
      settings: salon.settings,
    },
  })

  const onSubmit = handleSubmit((values) => {
    const invalid = validateWeek(week)
    setFormError(invalid)
    if (invalid) return

    update.mutate(
      {
        ...values,
        description: values.description || null,
        workingHours: week.map((d) => ({
          dayOfWeek: d.dayOfWeek,
          isOpen: d.enabled,
          startTime: d.enabled ? d.startTime : '00:00',
          endTime: d.enabled ? d.endTime : '00:00',
        })),
      },
      {
        onSuccess: () => toast('Podaci o salonu su sačuvani.'),
        onError: (error) =>
          setFormError(
            applyServerErrors(error, setError, [
              'name',
              'address',
              'phone',
              'email',
              'description',
              'settings.minBookingNoticeMinutes',
              'settings.maxBookingDaysAhead',
              'settings.cancellationDeadlineHours',
              'settings.maxActiveAppointmentsPerClient',
            ]),
          ),
      },
    )
  })

  const number = { valueAsNumber: true }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-10">
      {formError && <Alert>{formError}</Alert>}

      <section aria-labelledby="hours-title" className="grid gap-4">
        <h2 id="hours-title" className="text-4xl font-bold">
          Radno vreme salona
        </h2>
        <WeeklyHoursEditor value={week} onChange={setWeek} enabledLabel="Otvoreno" />
      </section>

      <section aria-labelledby="rules-title" className="grid gap-4">
        <h2 id="rules-title" className="text-4xl font-bold">
          Pravila zakazivanja
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Termini počinju na svakih"
            error={errors.settings?.slotIntervalMinutes?.message}
          >
            {(props) => (
              <Select {...props} {...register('settings.slotIntervalMinutes', number)}>
                {SLOT_INTERVALS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minuta
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <FormField
            label="Najkraći rok za zakazivanje (min)"
            type="number"
            inputMode="numeric"
            hint="Koliko minuta unapred klijent najkasnije može da zakaže."
            error={errors.settings?.minBookingNoticeMinutes?.message}
            {...register('settings.minBookingNoticeMinutes', number)}
          />
          <FormField
            label="Zakazivanje unapred (dana)"
            type="number"
            inputMode="numeric"
            error={errors.settings?.maxBookingDaysAhead?.message}
            {...register('settings.maxBookingDaysAhead', number)}
          />
          <FormField
            label="Rok za otkazivanje (sati pre termina)"
            type="number"
            inputMode="numeric"
            error={errors.settings?.cancellationDeadlineHours?.message}
            {...register('settings.cancellationDeadlineHours', number)}
          />
          <FormField
            label="Najviše predstojećih termina po klijentu"
            type="number"
            inputMode="numeric"
            error={errors.settings?.maxActiveAppointmentsPerClient?.message}
            {...register('settings.maxActiveAppointmentsPerClient', number)}
          />
        </div>
      </section>

      <section aria-labelledby="info-title" className="grid gap-4">
        <h2 id="info-title" className="text-4xl font-bold">
          Podaci o salonu
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Naziv" error={errors.name?.message} {...register('name')} />
          <FormField label="Adresa" error={errors.address?.message} {...register('address')} />
          <FormField
            label="Telefon"
            type="tel"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <FormField
            label="Email"
            type="email"
            error={errors.email?.message}
            {...register('email')}
          />
        </div>
        <Field label="Opis (prikazuje se na početnoj strani)" error={errors.description?.message}>
          {(props) => <Textarea {...props} {...register('description')} />}
        </Field>
      </section>

      <Button type="submit" disabled={update.isPending} className="w-fit">
        {update.isPending ? 'Čuvanje…' : 'Sačuvajte izmene'}
      </Button>
    </form>
  )
}

function ClosedDays() {
  const closedDays = useClosedDays()
  const add = useAddClosedDay()
  const remove = useRemoveClosedDay()
  const [date, setDate] = useState('')
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)
    if (!date) {
      setFormError('Izaberite datum.')
      return
    }
    add.mutate(
      { date, reason: reason.trim() || null },
      {
        onSuccess: () => {
          setDate('')
          setReason('')
          toast('Neradni dan je dodat.')
        },
        onError: (error) => setFormError(errorMessage(error)),
      },
    )
  }

  return (
    <section aria-labelledby="closed-title" className="grid gap-4">
      <div className="grid gap-1">
        <h2 id="closed-title" className="text-4xl font-bold">
          Neradni dani
        </h2>
        <p className="text-ink-muted">
          Praznici i drugi dani kada salon ne radi. Već zakazani termini se ne otkazuju automatski.
        </p>
      </div>

      {closedDays.isPending ? (
        <Spinner />
      ) : closedDays.isError ? (
        <LoadError error={closedDays.error} onRetry={() => void closedDays.refetch()} />
      ) : closedDays.data.length === 0 ? (
        <p className="text-ink-muted">Nema predstojećih neradnih dana.</p>
      ) : (
        <ul className="divide-y divide-chrome border-y border-chrome">
          {closedDays.data.map((day) => (
            <li key={day.id} className="flex items-center justify-between gap-3 py-3">
              <p>
                <span className="font-medium">{formatDate(day.date, 'EEEE, d. MMMM yyyy.')}</span>
                {day.reason && <span className="text-ink-muted"> · {day.reason}</span>}
              </p>
              <Button
                variant="ghost"
                size="sm"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(day.id, { onError: (error) => toast(errorMessage(error), 'error') })
                }
              >
                Uklonite
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
        {formError && <Alert className="sm:col-span-3">{formError}</Alert>}
        <FormField
          label="Datum"
          type="date"
          min={salonDate()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <FormField
          label="Razlog (opciono)"
          maxLength={200}
          placeholder="npr. Nova godina"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={add.isPending}>
          Dodajte neradni dan
        </Button>
      </form>
    </section>
  )
}

export function AdminHoursPage() {
  const salon = useSalon()

  return (
    <div className="grid max-w-3xl gap-10">
      <PageHeader
        title="Radno vreme"
        intro="Radno vreme salona, pravila zakazivanja i neradni dani."
      />
      {salon.isPending ? (
        <FullPageSpinner />
      ) : salon.isError ? (
        <LoadError error={salon.error} onRetry={() => void salon.refetch()} />
      ) : (
        <>
          <SalonForm salon={salon.data} />
          <ClosedDays />
        </>
      )}
    </div>
  )
}
