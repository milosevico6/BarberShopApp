import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { appointmentKeys, type Appointment } from '@/features/appointments/api'
import { useAuthStore } from '@/features/auth/store'
import { availabilityKeys } from '@/features/booking/api'
import { formatDayLong, formatTime } from '@/lib/datetime'
import { onHubEvent, reconnectHub, watchDay } from '@/lib/signalr'
import { toast } from '@/lib/toast'

/** Dok je komponenta prikazana, slobodni termini za dati datum se osvežavaju čim neko zakaže ili otkaže. */
export function useSlotUpdates(date: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!date) return
    const unwatch = watchDay(date)
    const off = onHubEvent('SlotsChanged', () => {
      void queryClient.invalidateQueries({ queryKey: availabilityKeys.all })
    })
    return () => {
      off()
      unwatch()
    }
  }, [date, queryClient])
}

/** Frizer i admin: obaveštenje u aplikaciji o novom ili otkazanom terminu + osvežavanje lista. */
export function useStaffNotifications() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)
  const role = useAuthStore((s) => s.user?.role)
  const isStaff = role === 'Barber' || role === 'Admin'

  useEffect(() => {
    if (!isStaff) return

    // Konekcija otvorena pre prijave nema ulogu — povezujemo se ponovo sa tokenom.
    void reconnectHub()

    const describe = (a: Appointment) =>
      `${a.client.firstName} ${a.client.lastName}, ${a.service.name} — ${formatDayLong(a.startsAt)} u ${formatTime(a.startsAt)}`

    const refresh = () => void queryClient.invalidateQueries({ queryKey: appointmentKeys.all })

    const offCreated = onHubEvent<Appointment>('AppointmentCreated', (a) => {
      toast(`Novi termin: ${describe(a)}`)
      refresh()
    })
    const offCancelled = onHubEvent<Appointment>('AppointmentCancelled', (a) => {
      // Sopstveno otkazivanje ne najavljujemo (frizer/admin već vidi rezultat).
      if (a.cancelledBy === 'Client') toast(`Otkazan termin: ${describe(a)}`, 'error')
      refresh()
    })

    return () => {
      offCreated()
      offCancelled()
    }
  }, [isStaff, userId, queryClient])
}
