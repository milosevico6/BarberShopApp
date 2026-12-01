import { useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Field, Textarea } from '@/components/ui/fields'
import { formatDayLong, formatTime } from '@/lib/datetime'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'
import { useCancelAppointment, type Appointment } from '../api'

/** Potvrda otkazivanja (nepovratna akcija) sa opcionim razlogom. */
export function CancelDialog({
  appointment,
  onClose,
}: {
  appointment: Appointment | null
  onClose: () => void
}) {
  const cancel = useCancelAppointment()
  const [reason, setReason] = useState('')

  const close = () => {
    setReason('')
    cancel.reset()
    onClose()
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!appointment) return
    cancel.mutate(
      { id: appointment.id, reason },
      {
        onSuccess: () => {
          toast('Termin je otkazan.')
          close()
        },
      },
    )
  }

  return (
    <Dialog
      open={appointment !== null}
      onClose={close}
      title="Otkazivanje termina"
      description={
        appointment
          ? `${appointment.service.name} — ${formatDayLong(appointment.startsAt)} u ${formatTime(appointment.startsAt)}`
          : undefined
      }
    >
      <form onSubmit={submit} className="grid gap-5">
        {cancel.isError && <Alert>{errorMessage(cancel.error)}</Alert>}
        <Field label="Razlog (opciono)">
          {(props) => (
            <Textarea
              {...props}
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={close}>
            Zadržite termin
          </Button>
          <Button
            type="submit"
            disabled={cancel.isPending}
            className="bg-leather text-tile hover:bg-leather/90"
          >
            {cancel.isPending ? 'Otkazivanje…' : 'Otkažite termin'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
