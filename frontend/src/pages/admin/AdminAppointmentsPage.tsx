import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Select } from '@/components/ui/fields'
import { FormField } from '@/components/ui/form-field'
import { FullPageSpinner } from '@/components/ui/spinner'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { STATUS_LABEL, useAppointments, type AppointmentStatus } from '@/features/appointments/api'
import { NewAppointmentDialog } from '@/features/appointments/components/NewAppointmentDialog'
import { StaffAppointmentList } from '@/features/appointments/components/StaffAppointmentList'
import { barberName, useBarbers } from '@/features/barbers/api'
import { addDays, salonDate } from '@/lib/datetime'

const PAGE_SIZE = 50
const STATUSES = Object.keys(STATUS_LABEL) as AppointmentStatus[]

export function AdminAppointmentsPage() {
  const barbers = useBarbers({ includeInactive: true })
  const [from, setFrom] = useState(() => salonDate())
  const [to, setTo] = useState(() => addDays(salonDate(), 6))
  const [barberId, setBarberId] = useState('')
  const [status, setStatus] = useState<AppointmentStatus | ''>('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)

  const appointments = useAppointments({ from, to, barberId, status, page, pageSize: PAGE_SIZE })
  const totalPages = appointments.data
    ? Math.max(1, Math.ceil(appointments.data.totalCount / PAGE_SIZE))
    : 1

  /** Svaka promena filtera vraća na prvu stranu. */
  const filter =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value)
      setPage(1)
    }

  return (
    <div className="grid max-w-5xl gap-6">
      <PageHeader
        title="Termini"
        actions={<Button onClick={() => setCreating(true)}>Novi termin</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField
          label="Od"
          type="date"
          value={from}
          max={to}
          onChange={(e) => filter(setFrom)(e.target.value)}
        />
        <FormField
          label="Do"
          type="date"
          value={to}
          min={from}
          onChange={(e) => filter(setTo)(e.target.value)}
        />
        <Field label="Frizer">
          {(props) => (
            <Select
              {...props}
              value={barberId}
              onChange={(e) => filter(setBarberId)(e.target.value)}
            >
              <option value="">Svi frizeri</option>
              {barbers.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {barberName(b)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Status">
          {(props) => (
            <Select
              {...props}
              value={status}
              onChange={(e) => filter(setStatus)(e.target.value as AppointmentStatus | '')}
            >
              <option value="">Svi statusi</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      {appointments.isPending ? (
        <FullPageSpinner />
      ) : appointments.isError ? (
        <LoadError error={appointments.error} onRetry={() => void appointments.refetch()} />
      ) : appointments.data.items.length === 0 ? (
        <EmptyState title="Nema termina za izabrane filtere">
          Promenite period ili filtere, ili zakažite novi termin.
        </EmptyState>
      ) : (
        <>
          <p className="text-sm text-ink-muted" aria-live="polite">
            Ukupno termina: {appointments.data.totalCount}
          </p>
          <StaffAppointmentList appointments={appointments.data.items} showBarber />
          {totalPages > 1 && (
            <nav aria-label="Strane" className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Prethodna
              </Button>
              <span className="text-sm text-ink-muted">
                Strana {page} od {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Sledeća
              </Button>
            </nav>
          )}
        </>
      )}

      <NewAppointmentDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  )
}
