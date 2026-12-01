import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Checkbox, Field, Textarea } from '@/components/ui/fields'
import { FormField } from '@/components/ui/form-field'
import { FullPageSpinner } from '@/components/ui/spinner'
import { Badge, EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { applyServerErrors } from '@/features/auth/serverErrors'
import { useSaveService, useServices, type Service } from '@/features/services/api'
import { formatDuration, formatPrice } from '@/lib/datetime'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'

// Ista pravila kao SaveServiceRequestValidator na backendu.
const serviceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Naziv je obavezan.')
    .max(100, 'Naziv može imati najviše 100 karaktera.'),
  description: z.string().trim().max(1000, 'Opis može imati najviše 1000 karaktera.'),
  durationMinutes: z
    .number({ error: 'Unesite trajanje u minutima.' })
    .int('Unesite ceo broj minuta.')
    .min(5, 'Trajanje mora biti između 5 i 480 minuta.')
    .max(480, 'Trajanje mora biti između 5 i 480 minuta.')
    .refine((v) => v % 5 === 0, 'Trajanje mora biti deljivo sa 5 minuta.'),
  price: z
    .number({ error: 'Unesite cenu.' })
    .min(0, 'Cena ne može biti negativna.')
    .max(1_000_000, 'Cena može biti najviše 1.000.000 RSD.'),
  isActive: z.boolean(),
})
type ServiceValues = z.infer<typeof serviceSchema>

function ServiceForm({ service, onDone }: { service: Service | null; onDone: () => void }) {
  const save = useSaveService()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ServiceValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: service?.name ?? '',
      description: service?.description ?? '',
      durationMinutes: service?.durationMinutes ?? 30,
      price: service?.price ?? 1000,
      isActive: service?.isActive ?? true,
    },
  })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    save.mutate(
      { ...values, id: service?.id, description: values.description || null },
      {
        onSuccess: () => {
          toast('Usluga je sačuvana.')
          onDone()
        },
        onError: (error) =>
          setFormError(
            applyServerErrors(error, setError, ['name', 'description', 'durationMinutes', 'price']),
          ),
      },
    )
  })

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {formError && <Alert>{formError}</Alert>}
      <FormField label="Naziv" error={errors.name?.message} {...register('name')} />
      <Field label="Opis (opciono)" error={errors.description?.message}>
        {(props) => <Textarea {...props} {...register('description')} />}
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="Trajanje (min)"
          type="number"
          inputMode="numeric"
          min={5}
          step={5}
          hint="Termini počinju na svakih 15 minuta."
          error={errors.durationMinutes?.message}
          {...register('durationMinutes', { valueAsNumber: true })}
        />
        <FormField
          label="Cena (RSD)"
          type="number"
          inputMode="decimal"
          min={0}
          step={10}
          error={errors.price?.message}
          {...register('price', { valueAsNumber: true })}
        />
      </div>
      <Checkbox label="Usluga je u ponudi (može se zakazati)" {...register('isActive')} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Odustanite
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Čuvanje…' : 'Sačuvajte uslugu'}
        </Button>
      </div>
    </form>
  )
}

export function AdminServicesPage() {
  const services = useServices({ includeInactive: true })
  const save = useSaveService()
  /** undefined = zatvoreno, null = nova usluga */
  const [editing, setEditing] = useState<Service | null | undefined>(undefined)

  const setActive = (service: Service, isActive: boolean) =>
    save.mutate(
      { ...service, isActive },
      {
        onSuccess: () =>
          toast(isActive ? 'Usluga je vraćena u ponudu.' : 'Usluga je povučena iz ponude.'),
        onError: (error) => toast(errorMessage(error), 'error'),
      },
    )

  return (
    <div className="grid max-w-4xl gap-8">
      <PageHeader
        title="Usluge"
        intro="Povučena usluga ostaje u istoriji termina, ali se više ne može zakazati."
        actions={<Button onClick={() => setEditing(null)}>Dodajte uslugu</Button>}
      />

      {services.isPending ? (
        <FullPageSpinner />
      ) : services.isError ? (
        <LoadError error={services.error} onRetry={() => void services.refetch()} />
      ) : services.data.length === 0 ? (
        <EmptyState title="Još nema usluga">
          Dodajte prvu uslugu da bi klijenti mogli da zakazuju.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-chrome border-y border-chrome">
          {services.data.map((service) => (
            <li
              key={service.id}
              className="grid gap-3 py-4 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <div className="grid gap-0.5">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {service.name}
                  {!service.isActive && <Badge>Nije u ponudi</Badge>}
                </p>
                <p className="text-[0.9375rem] text-ink-muted">
                  {formatDuration(service.durationMinutes)} · {formatPrice(service.price)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing(service)}>
                  Izmenite
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={save.isPending}
                  onClick={() => setActive(service, !service.isActive)}
                >
                  {service.isActive ? 'Povucite iz ponude' : 'Vratite u ponudu'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing ? 'Izmena usluge' : 'Nova usluga'}
      >
        <ServiceForm service={editing ?? null} onDone={() => setEditing(undefined)} />
      </Dialog>
    </div>
  )
}
