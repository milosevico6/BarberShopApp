import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/http'
import type { ClosedDay, Salon, UpdateSalonRequest } from './types'

export const salonKeys = {
  info: ['salon'] as const,
  closedDays: ['salon', 'closed-days'] as const,
}

export function useSalon() {
  return useQuery({
    queryKey: salonKeys.info,
    queryFn: ({ signal }) => api<Salon>('/api/salon', { signal }),
    staleTime: 5 * 60_000,
  })
}

export function useUpdateSalon() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateSalonRequest) => api<Salon>('/api/salon', { method: 'PUT', body }),
    onSuccess: (salon) => {
      queryClient.setQueryData(salonKeys.info, salon)
      void queryClient.invalidateQueries({ queryKey: ['availability'] })
    },
  })
}

/** Neradni dani salona (današnji i budući). */
export function useClosedDays() {
  return useQuery({
    queryKey: salonKeys.closedDays,
    queryFn: ({ signal }) => api<ClosedDay[]>('/api/salon/closed-days', { signal }),
  })
}

export function useAddClosedDay() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { date: string; reason: string | null }) =>
      api<ClosedDay>('/api/salon/closed-days', { method: 'POST', body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: salonKeys.closedDays })
      void queryClient.invalidateQueries({ queryKey: ['availability'] })
    },
  })
}

export function useRemoveClosedDay() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<void>(`/api/salon/closed-days/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: salonKeys.closedDays })
      void queryClient.invalidateQueries({ queryKey: ['availability'] })
    },
  })
}
