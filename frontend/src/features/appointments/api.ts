import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qs } from '@/lib/errors'
import { api } from '@/lib/http'

export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Cancelled' | 'Completed' | 'NoShow'

export type Appointment = {
  id: string
  startsAt: string
  endsAt: string
  status: AppointmentStatus
  service: { id: string; name: string; durationMinutes: number; price: number }
  barber: { id: string; firstName: string; lastName: string }
  client: { id: string; firstName: string; lastName: string; phone: string }
  note: string | null
  cancelledBy: 'Client' | 'Barber' | 'Admin' | null
  cancellationReason: string | null
  createdAt: string
}

export type CreateAppointmentRequest = {
  serviceId: string
  /** null = bilo koji slobodan frizer */
  barberId: string | null
  startsAt: string
  note?: string | null
  /** Samo admin. */
  clientId?: string
}

export type Paged<T> = { items: T[]; page: number; pageSize: number; totalCount: number }

export type AppointmentFilters = {
  from?: string
  to?: string
  barberId?: string
  status?: AppointmentStatus | ''
  page?: number
  pageSize?: number
}

export const appointmentKeys = {
  all: ['appointments'] as const,
  my: (scope: 'upcoming' | 'past') => ['appointments', 'my', scope] as const,
  list: (filters: AppointmentFilters) => ['appointments', 'list', filters] as const,
}

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  Pending: 'Na čekanju',
  Confirmed: 'Potvrđen',
  Cancelled: 'Otkazan',
  Completed: 'Završen',
  NoShow: 'Nije došao',
}

export const isActive = (a: Pick<Appointment, 'status'>) =>
  a.status === 'Pending' || a.status === 'Confirmed'

export function useMyAppointments(scope: 'upcoming' | 'past') {
  return useQuery({
    queryKey: appointmentKeys.my(scope),
    queryFn: ({ signal }) => api<Appointment[]>(`/api/appointments/my${qs({ scope })}`, { signal }),
  })
}

/** Lista za frizera (samo svoji) i admina. */
export function useAppointments(filters: AppointmentFilters, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: appointmentKeys.list(filters),
    queryFn: ({ signal }) => api<Paged<Appointment>>(`/api/appointments${qs(filters)}`, { signal }),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}

/** Posle svake promene termina osvežavamo i liste termina i slobodne slotove. */
function useInvalidateAppointments() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: appointmentKeys.all })
    void queryClient.invalidateQueries({ queryKey: ['availability'] })
    void queryClient.invalidateQueries({ queryKey: ['stats'] })
  }
}

export function useCreateAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: (body: CreateAppointmentRequest) =>
      api<Appointment>('/api/appointments', { method: 'POST', body }),
    // I kod greške (npr. 409 slot-taken) slotovi su se promenili.
    onSettled: invalidate,
  })
}

export function useCancelAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      api<Appointment>(`/api/appointments/${id}/cancel`, {
        method: 'POST',
        body: { reason: reason?.trim() || null },
      }),
    onSettled: invalidate,
  })
}

export function useFinishAppointment() {
  const invalidate = useInvalidateAppointments()
  return useMutation({
    mutationFn: ({ id, outcome }: { id: string; outcome: 'complete' | 'no-show' }) =>
      api<Appointment>(`/api/appointments/${id}/${outcome}`, { method: 'POST' }),
    onSettled: invalidate,
  })
}
