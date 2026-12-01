import { useMutation, useQuery } from '@tanstack/react-query'
import { qs } from '@/lib/errors'
import { api } from '@/lib/http'

export type Client = {
  id: string
  firstName: string
  lastName: string
  phone: string
  email: string | null
}

export type CreateClientRequest = Omit<Client, 'id'>

/** Pretraga klijenata za ručno zakazivanje (admin). */
export function useClientSearch(search: string, enabled = true) {
  return useQuery({
    queryKey: ['clients', search] as const,
    queryFn: ({ signal }) => api<Client[]>(`/api/clients${qs({ search })}`, { signal }),
    enabled,
    staleTime: 30_000,
  })
}

export function useCreateClient() {
  return useMutation({
    mutationFn: (body: CreateClientRequest) =>
      api<Client>('/api/clients', { method: 'POST', body }),
  })
}
