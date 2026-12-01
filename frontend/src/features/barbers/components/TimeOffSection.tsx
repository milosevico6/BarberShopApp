import { useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/fields'
import { FormField } from '@/components/ui/form-field'
import { Spinner } from '@/components/ui/spinner'
import { LoadError } from '@/components/ui/states'
import { addDays, formatDateShort, formatTime, salonDate, salonLocalToUtc } from '@/lib/datetime'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'
import { useAddTimeOff, useRemoveTimeOff, useTimeOff, type TimeOff } from '../api'

function describe(item: TimeOff) {
  const sameDay =
    salonDate(item.startsAt) === salonDate(new Date(new Date(item.endsAt).getTime() - 1))
  const wholeDays = formatTime(item.startsAt) === '00:00' && formatTime(item.endsAt) === '00:00'

  if (wholeDays) {
    const lastDay = new Date(new Date(item.endsAt).getTime() - 1)
    return sameDay
      ? `${formatDateShort(item.startsAt)} — ceo dan`
      : `${formatDateShort(item.startsAt)} – ${formatDateShort(lastDay)}`
  }
  return sameDay
    ? `${formatDateShort(item.startsAt)}, ${formatTime(item.startsAt)}–${formatTime(item.endsAt)}`
    : `${formatDateShort(item.startsAt)} ${formatTime(item.startsAt)} – ${formatDateShort(item.endsAt)} ${formatTime(item.endsAt)}`
}

/** Odsustva frizera (godišnji, bolovanje, pauza): lista + unos. U tom periodu nema slobodnih termina. */
export function TimeOffSection({ barberId }: { barberId: string }) {
  const timeOff = useTimeOff(barberId)
  const add = useAddTimeOff(barberId)
  const remove = useRemoveTimeOff(barberId)

  const today = salonDate()
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [allDay, setAllDay] = useState(true)
  const [startTime, setStartTime] = useState('12:00')
  const [endTime, setEndTime] = useState('13:00')
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)

    const lastDay = allDay ? to : from
    const startsAt = salonLocalToUtc(from, allDay ? '00:00' : startTime)
    const endsAt = allDay
      ? salonLocalToUtc(addDays(lastDay, 1), '00:00')
      : salonLocalToUtc(from, endTime)

    if (!from || !lastDay || endsAt <= startsAt) {
      setFormError('Kraj odsustva mora biti posle početka.')
      return
    }

    add.mutate(
      { startsAt, endsAt, reason: reason.trim() || null },
      {
        onSuccess: () => {
          setReason('')
          toast('Odsustvo je sačuvano.')
        },
        onError: (error) => setFormError(errorMessage(error)),
      },
    )
  }

  return (
    <div className="grid gap-5">
      {timeOff.isPending ? (
        <Spinner />
      ) : timeOff.isError ? (
        <LoadError error={timeOff.error} onRetry={() => void timeOff.refetch()} />
      ) : timeOff.data.length === 0 ? (
        <p className="text-ink-muted">Nema unetih odsustava.</p>
      ) : (
        <ul className="divide-y divide-chrome border-y border-chrome">
          {timeOff.data.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-3">
              <p>
                <span className="font-medium tabular-nums">{describe(item)}</span>
                {item.reason && <span className="text-ink-muted"> · {item.reason}</span>}
              </p>
              <Button
                variant="ghost"
                size="sm"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate(item.id, {
                    onError: (error) => toast(errorMessage(error), 'error'),
                  })
                }
              >
                Uklonite
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="grid gap-4 rounded-panel border border-chrome p-4">
        <p className="font-medium">Novo odsustvo</p>
        {formError && <Alert>{formError}</Alert>}

        <Checkbox
          label="Ceo dan (ili više dana)"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={allDay ? 'Od datuma' : 'Datum'}
            type="date"
            min={today}
            required
            value={from}
            onChange={(e) => {
              setFrom(e.target.value)
              if (e.target.value > to) setTo(e.target.value)
            }}
          />
          {allDay ? (
            <FormField
              label="Do datuma (uključivo)"
              type="date"
              min={from}
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <FormField
                label="Od"
                type="time"
                step={900}
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
              <FormField
                label="Do"
                type="time"
                step={900}
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          )}
        </div>

        <FormField
          label="Razlog (opciono)"
          maxLength={200}
          placeholder="npr. godišnji odmor, pauza"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        <Button type="submit" disabled={add.isPending} className="w-fit">
          {add.isPending ? 'Čuvanje…' : 'Sačuvajte odsustvo'}
        </Button>
      </form>
    </div>
  )
}
