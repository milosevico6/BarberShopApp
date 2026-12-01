import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qs } from '@/lib/errors'
import { api } from '@/lib/http'

export type Service = {
  id: string
  name: string
  description: string | null
  durationMinutes: number
  price: number
  isActive: boolean
}

export type SaveServiceRequest = Omit<Service, 'id'>

export const serviceKeys = {
  all: ['services'] as const,
  list: (includeInactive: boolean) => ['services', { includeInactive }] as const,
}

export function useServices(options: { includeInactive?: boolean } = {}) {
  const includeInactive = options.includeInactive ?? false
  return useQuery({
    queryKey: serviceKeys.list(includeInactive),
    queryFn: ({ signal }) =>
      api<Service[]>(`/api/services${qs({ includeInactive: includeInactive || undefined })}`, {
        signal,
      }),
    staleTime: 60_000,
  })
}

export function useSaveService() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: SaveServiceRequest & { id?: string }) =>
      id
        ? api<Service>(`/api/services/${id}`, { method: 'PUT', body })
        : api<Service>('/api/services', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: serviceKeys.all }),
  })
}

export function useDeactivateService() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<void>(`/api/services/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: serviceKeys.all }),
  })
}
