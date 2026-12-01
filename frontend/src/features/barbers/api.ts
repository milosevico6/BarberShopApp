import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { DayOfWeek } from '@/lib/datetime'
import { qs } from '@/lib/errors'
import { api } from '@/lib/http'

export type Barber = {
  id: string
  firstName: string
  lastName: string
  bio: string | null
  photoUrl: string | null
  serviceIds: string[]
  isActive: boolean
  /** Samo za admina; javno je null. */
  email: string | null
  phone: string | null
}

export type CreateBarberRequest = {
  firstName: string
  lastName: string
  email: string
  phone: string
  password: string
  bio: string | null
  photoUrl: string | null
  serviceIds: string[]
}

export type UpdateBarberRequest = Omit<CreateBarberRequest, 'email' | 'password'> & {
  isActive: boolean
}

export type WorkingHours = {
  dayOfWeek: DayOfWeek
  startTime: string // "09:00", lokalno vreme salona
  endTime: string
  isWorking: boolean
}

export type TimeOff = { id: string; startsAt: string; endsAt: string; reason: string | null }

export const barberKeys = {
  all: ['barbers'] as const,
  list: (filters: { serviceId?: string; includeInactive?: boolean }) =>
    ['barbers', 'list', filters] as const,
  me: ['barbers', 'me'] as const,
  workingHours: (id: string) => ['barbers', id, 'working-hours'] as const,
  timeOff: (id: string) => ['barbers', id, 'time-off'] as const,
}

export const barberName = (b: { firstName: string; lastName: string }) =>
  `${b.firstName} ${b.lastName}`

export function useBarbers(filters: { serviceId?: string; includeInactive?: boolean } = {}) {
  return useQuery({
    queryKey: barberKeys.list(filters),
    queryFn: ({ signal }) =>
      api<Barber[]>(
        `/api/barbers${qs({ serviceId: filters.serviceId, includeInactive: filters.includeInactive || undefined })}`,
        { signal },
      ),
    staleTime: 60_000,
  })
}

/** Frizerski profil prijavljenog frizera. */
export function useMyBarber() {
  return useQuery({
    queryKey: barberKeys.me,
    queryFn: ({ signal }) => api<Barber>('/api/barbers/me', { signal }),
    staleTime: 5 * 60_000,
  })
}

export function useCreateBarber() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateBarberRequest) =>
      api<Barber>('/api/barbers', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: barberKeys.all }),
  })
}

export function useUpdateBarber() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: UpdateBarberRequest & { id: string }) =>
      api<Barber>(`/api/barbers/${id}`, { method: 'PUT', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: barberKeys.all }),
  })
}

export function useWorkingHours(barberId: string | undefined) {
  return useQuery({
    queryKey: barberKeys.workingHours(barberId ?? ''),
    queryFn: ({ signal }) =>
      api<WorkingHours[]>(`/api/barbers/${barberId}/working-hours`, { signal }),
    enabled: Boolean(barberId),
  })
}

export function useUpdateWorkingHours(barberId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: WorkingHours[]) =>
      api<WorkingHours[]>(`/api/barbers/${barberId}/working-hours`, { method: 'PUT', body }),
    onSuccess: (data) => {
      queryClient.setQueryData(barberKeys.workingHours(barberId), data)
      void queryClient.invalidateQueries({ queryKey: ['availability'] })
    },
  })
}

export function useTimeOff(barberId: string | undefined) {
  return useQuery({
    queryKey: barberKeys.timeOff(barberId ?? ''),
    queryFn: ({ signal }) => api<TimeOff[]>(`/api/barbers/${barberId}/time-off`, { signal }),
    enabled: Boolean(barberId),
  })
}

export function useAddTimeOff(barberId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { startsAt: string; endsAt: string; reason: string | null }) =>
      api<TimeOff>(`/api/barbers/${barberId}/time-off`, { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: barberKeys.timeOff(barberId) }),
  })
}

export function useRemoveTimeOff(barberId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (timeOffId: string) =>
      api<void>(`/api/barbers/${barberId}/time-off/${timeOffId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: barberKeys.timeOff(barberId) }),
  })
}
