import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { qs } from '@/lib/errors'
import { api } from '@/lib/http'

export type Slot = { startsAt: string; barberIds: string[] }
export type Availability = { date: string; slots: Slot[] }

type Filters = { serviceId: string | undefined; barberId?: string | null }

export const availabilityKeys = {
  all: ['availability'] as const,
  day: (filters: Filters & { date: string | undefined }) =>
    ['availability', 'day', filters] as const,
  days: (filters: Filters & { from: string; to: string }) =>
    ['availability', 'days', filters] as const,
}

/** Slobodni termini za uslugu na lokalni datum salona. */
export function useAvailability(filters: Filters & { date: string | undefined }) {
  const { serviceId, barberId, date } = filters
  return useQuery({
    queryKey: availabilityKeys.day({ serviceId, barberId: barberId ?? null, date }),
    queryFn: ({ signal }) =>
      api<Availability>(`/api/availability${qs({ serviceId, date, barberId })}`, { signal }),
    enabled: Boolean(serviceId && date),
    // Slotovi se brzo menjaju; SignalR ih dodatno osvežava kad neko zakaže.
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}

/** Datumi u opsegu koji imaju bar jedan slobodan termin. */
export function useAvailableDays(filters: Filters & { from: string; to: string }) {
  const { serviceId, barberId, from, to } = filters
  return useQuery({
    queryKey: availabilityKeys.days({ serviceId, barberId: barberId ?? null, from, to }),
    queryFn: ({ signal }) =>
      api<{ dates: string[] }>(`/api/availability/days${qs({ serviceId, from, to, barberId })}`, {
        signal,
      }),
    enabled: Boolean(serviceId),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  })
}
