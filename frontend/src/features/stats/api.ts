import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { qs } from '@/lib/errors'
import { api } from '@/lib/http'

export type StatsSummary = {
  from: string
  to: string
  totalAppointments: number
  completed: number
  cancelled: number
  noShow: number
  upcoming: number
  /** Zbir cena završenih termina (RSD). */
  revenue: number
  byBarber: {
    barberId: string
    firstName: string
    lastName: string
    totalAppointments: number
    completed: number
    revenue: number
  }[]
  byDay: { date: string; totalAppointments: number; completed: number; revenue: number }[]
}

export function useStatsSummary(range: { from: string; to: string }) {
  return useQuery({
    queryKey: ['stats', 'summary', range] as const,
    queryFn: ({ signal }) => api<StatsSummary>(`/api/stats/summary${qs(range)}`, { signal }),
    placeholderData: keepPreviousData,
  })
}
