import { useCallback, useDeferredValue, useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Select, Textarea } from '@/components/ui/fields'
import { FormField } from '@/components/ui/form-field'
import { barberName, useBarbers } from '@/features/barbers/api'
import { SlotPicker } from '@/features/booking/components/SlotPicker'
import { useClientSearch, useCreateClient, type Client } from '@/features/clients/api'
import { useSalon } from '@/features/salon/api'
import { useServices } from '@/features/services/api'
import { formatDayLong, formatTime } from '@/lib/datetime'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'
import { useCreateAppointment } from '../api'

const clientLabel = (c: Client) => `${c.firstName} ${c.lastName} · ${c.phone}`

/** Izbor postojećeg klijenta (pretraga) ili unos novog (telefonski poziv). */
function ClientPicker({ onPick }: { onPick: (client: Client) => void }) {
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const results = useClientSearch(deferredSearch)
  const create = useCreateClient()

  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ firstName: '', lastName: '', phone: '', email: '' })
  const setField = (field: keyof typeof draft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((d) => ({ ...d, [field]: e.target.value }))

  if (adding) {
    return (
      <div className="grid gap-4 rounded-panel border border-chrome p-4">
        <p className="font-medium">Novi klijent</p>
        {create.isError && <Alert>{errorMessage(create.error)}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Ime" value={draft.firstName} onChange={setField('firstName')} />
          <FormField label="Prezime" value={draft.lastName} onChange={setField('lastName')} />
          <FormField
            label="Telefon"
            type="tel"
            inputMode="tel"
            value={draft.phone}
            onChange={setField('phone')}
          />
          <FormField
            label="Email (opciono)"
            type="email"
            value={draft.email}
            onChange={setField('email')}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={create.isPending}
            onClick={() =>
              create.mutate({ ...draft, email: draft.email.trim() || null }, { onSuccess: onPick })
            }
          >
            Sačuvajte klijenta
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
            Nazad na pretragu
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-2">
      <FormField
        label="Klijent"
        type="search"
        placeholder="Ime, prezime ili telefon"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {results.isError && <Alert>{errorMessage(results.error)}</Alert>}
      {results.data && (
        <ul className="max-h-44 divide-y divide-chrome overflow-y-auto rounded-control border border-chrome">
          {results.data.map((client) => (
            <li key={client.id}>
              <button
                type="button"
                className="w-full px-3 py-2.5 text-left text-[0.9375rem] hover:bg-chrome-soft"
                onClick={() => onPick(client)}
              >
                {clientLabel(client)}
              </button>
            </li>
          ))}
          {results.data.length === 0 && (
            <li className="px-3 py-2.5 text-[0.9375rem] text-ink-muted">
              Nema klijenta sa tim podacima.
            </li>
          )}
        </ul>
      )}
      <Button
        type="button"
        variant="link"
        size="sm"
        className="w-fit"
        onClick={() => setAdding(true)}
      >
        Unesite novog klijenta
      </Button>
    </div>
  )
}

function NewAppointmentForm({ onDone }: { onDone: () => void }) {
  const salon = useSalon()
  const services = useServices()
  const barbers = useBarbers()
  const create = useCreateAppointment()

  const [client, setClient] = useState<Client | null>(null)
  const [serviceId, setServiceId] = useState('')
  const [barberId, setBarberId] = useState('')
  const [date, setDate] = useState<string>()
  const [startsAt, setStartsAt] = useState<string>()
  const [note, setNote] = useState('')

  const onDateChange = useCallback((next: string) => {
    setDate(next)
    setStartsAt(undefined)
  }, [])

  const offeredBarbers = (barbers.data ?? []).filter(
    (b) => !serviceId || b.serviceIds.includes(serviceId),
  )

  const submit = () => {
    if (!client || !serviceId || !startsAt) return
    create.mutate(
      {
        clientId: client.id,
        serviceId,
        barberId: barberId || null,
        startsAt,
        note: note.trim() || null,
      },
      {
        onSuccess: (a) => {
          toast(
            `Zakazano: ${formatDayLong(a.startsAt)} u ${formatTime(a.startsAt)}, ${barberName(a.barber)}.`,
          )
          onDone()
        },
        onError: () => setStartsAt(undefined),
      },
    )
  }

  return (
    <div className="grid gap-5">
      {create.isError && <Alert>{errorMessage(create.error)}</Alert>}

      {client ? (
        <div className="flex items-center justify-between gap-3 rounded-control border border-chrome bg-surface px-3 py-2.5">
          <p>
            <span className="text-sm text-ink-muted">Klijent: </span>
            <span className="font-medium">{clientLabel(client)}</span>
          </p>
          <Button type="button" variant="link" size="sm" onClick={() => setClient(null)}>
            Promenite
          </Button>
        </div>
      ) : (
        <ClientPicker onPick={setClient} />
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Usluga">
          {(props) => (
            <Select
              {...props}
              value={serviceId}
              onChange={(e) => {
                setServiceId(e.target.value)
                setBarberId('')
                setStartsAt(undefined)
              }}
            >
              <option value="">Izaberite uslugu</option>
              {services.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Frizer">
          {(props) => (
            <Select
              {...props}
              value={barberId}
              onChange={(e) => {
                setBarberId(e.target.value)
                setStartsAt(undefined)
              }}
            >
              <option value="">Bilo koji frizer</option>
              {offeredBarbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {barberName(b)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {serviceId && salon.data && (
        <SlotPicker
          serviceId={serviceId}
          barberId={barberId || null}
          maxDaysAhead={salon.data.settings.maxBookingDaysAhead}
          date={date}
          onDateChange={onDateChange}
          selected={startsAt}
          onSelect={setStartsAt}
        />
      )}

      <Field label="Napomena (opciono)">
        {(props) => (
          <Textarea
            {...props}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>
          Odustanite
        </Button>
        <Button
          type="button"
          onClick={submit}
          disabled={!client || !serviceId || !startsAt || create.isPending}
        >
          {create.isPending ? 'Zakazivanje…' : 'Zakažite termin'}
        </Button>
      </div>
    </div>
  )
}

/** Ručno zakazivanje za klijenta (admin). */
export function NewAppointmentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Novi termin"
      description="Zakazivanje za klijenta koji je pozvao ili došao u salon."
      className="max-w-2xl"
    >
      <NewAppointmentForm onDone={onClose} />
    </Dialog>
  )
}
