import type { Appointment } from '@/features/appointments/api'
import type { AuthResponse } from '@/features/auth/types'
import type { Barber } from '@/features/barbers/api'
import type { Salon } from '@/features/salon/types'
import type { Service } from '@/features/services/api'

// Test podaci u istom obliku kao odgovori backenda (vidi PROJECT_CONTEXT.md, sekcija 8).

export const salonFixture: Salon = {
  id: '00000000-0000-0000-0000-000000000001',
  name: 'Berbernica Klasik',
  address: 'Bulevar oslobođenja 12, Novi Sad',
  phone: '+381 21 123 4567',
  email: 'kontakt@barberbook.local',
  description: 'Klasična berbernica sa modernim pristupom.',
  timeZone: 'Europe/Belgrade',
  workingHours: [
    { dayOfWeek: 'Monday', startTime: '09:00', endTime: '20:00', isOpen: true },
    { dayOfWeek: 'Tuesday', startTime: '09:00', endTime: '20:00', isOpen: true },
    { dayOfWeek: 'Wednesday', startTime: '09:00', endTime: '20:00', isOpen: true },
    { dayOfWeek: 'Thursday', startTime: '09:00', endTime: '20:00', isOpen: true },
    { dayOfWeek: 'Friday', startTime: '09:00', endTime: '20:00', isOpen: true },
    { dayOfWeek: 'Saturday', startTime: '09:00', endTime: '15:00', isOpen: true },
    { dayOfWeek: 'Sunday', startTime: '00:00', endTime: '00:00', isOpen: false },
  ],
  settings: {
    slotIntervalMinutes: 15,
    minBookingNoticeMinutes: 60,
    maxBookingDaysAhead: 30,
    cancellationDeadlineHours: 2,
    maxActiveAppointmentsPerClient: 3,
  },
}

export const clientAuthFixture: AuthResponse = {
  accessToken: 'test-access-token',
  expiresAt: '2026-10-20T08:15:00Z',
  user: {
    id: '00000000-0000-0000-0000-000000000010',
    firstName: 'Petar',
    lastName: 'Klijentović',
    email: 'klijent@barberbook.local',
    phone: '+381 65 555 5555',
    role: 'Client',
  },
}

export const serviceFixtures: Service[] = [
  {
    id: '00000000-0000-0000-0000-0000000000a1',
    name: 'Muško šišanje',
    description: 'Šišanje makazama i mašinicom.',
    durationMinutes: 30,
    price: 1200,
    isActive: true,
  },
  {
    id: '00000000-0000-0000-0000-0000000000a2',
    name: 'Brijanje britvom',
    description: null,
    durationMinutes: 30,
    price: 1000,
    isActive: true,
  },
]

export const barberFixtures: Barber[] = [
  {
    id: '00000000-0000-0000-0000-0000000000b1',
    firstName: 'Marko',
    lastName: 'Petrović',
    bio: 'Klasični rezovi i brijanje britvom.',
    photoUrl: null,
    serviceIds: serviceFixtures.map((s) => s.id),
    isActive: true,
    email: null,
    phone: null,
  },
  {
    id: '00000000-0000-0000-0000-0000000000b2',
    firstName: 'Nikola',
    lastName: 'Jovanović',
    bio: null,
    photoUrl: null,
    serviceIds: ['00000000-0000-0000-0000-0000000000a1'],
    isActive: true,
    email: null,
    phone: null,
  },
]

/** Termin kakav backend vraća posle zakazivanja. */
export function appointmentFixture(overrides: Partial<Appointment> = {}): Appointment {
  const service = serviceFixtures[0] as Service
  const barber = barberFixtures[0] as Barber
  const { id, firstName, lastName, phone } = clientAuthFixture.user
  return {
    id: '00000000-0000-0000-0000-0000000000c1',
    startsAt: '2026-10-20T08:00:00Z',
    endsAt: '2026-10-20T08:30:00Z',
    status: 'Confirmed',
    service: { id: service.id, name: service.name, durationMinutes: 30, price: service.price },
    barber: { id: barber.id, firstName: barber.firstName, lastName: barber.lastName },
    client: { id, firstName, lastName, phone },
    note: null,
    cancelledBy: null,
    cancellationReason: null,
    createdAt: '2026-10-19T10:00:00Z',
    ...overrides,
  }
}
