import type { DayOfWeek } from '@/lib/datetime'

export type SalonWorkingHours = {
  dayOfWeek: DayOfWeek
  startTime: string // "09:00", lokalno vreme salona
  endTime: string
  isOpen: boolean
}

export type SalonSettings = {
  slotIntervalMinutes: number
  minBookingNoticeMinutes: number
  maxBookingDaysAhead: number
  cancellationDeadlineHours: number
  maxActiveAppointmentsPerClient: number
}

export type Salon = {
  id: string
  name: string
  address: string
  phone: string
  email: string
  description: string | null
  timeZone: string
  workingHours: SalonWorkingHours[]
  settings: SalonSettings
}

export type UpdateSalonRequest = Omit<Salon, 'id' | 'timeZone'>

export type ClosedDay = { id: string; date: string; reason: string | null }
