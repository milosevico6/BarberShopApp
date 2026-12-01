import { DAY_NAMES, WEEK, minutesOf, type DayOfWeek } from '@/lib/datetime'
import type { SalonWorkingHours } from './types'

export type OpenStatus =
  | { kind: 'open'; closesAt: string }
  | { kind: 'opens-later-today'; opensAt: string }
  | { kind: 'closed'; nextDay: DayOfWeek; opensAt: string; isTomorrow: boolean }
  | { kind: 'unknown' }

function hoursFor(hours: SalonWorkingHours[], day: DayOfWeek) {
  return hours.find((h) => h.dayOfWeek === day && h.isOpen)
}

/** Da li je salon sada otvoren, i ako nije — kada otvara. */
export function getOpenStatus(
  hours: SalonWorkingHours[],
  now: { day: DayOfWeek; minutes: number },
): OpenStatus {
  const today = hoursFor(hours, now.day)
  if (today) {
    const start = minutesOf(today.startTime)
    const end = minutesOf(today.endTime)
    if (now.minutes >= start && now.minutes < end) return { kind: 'open', closesAt: today.endTime }
    if (now.minutes < start) return { kind: 'opens-later-today', opensAt: today.startTime }
  }

  const todayIndex = WEEK.indexOf(now.day)
  for (let offset = 1; offset <= 7; offset++) {
    const day = WEEK[(todayIndex + offset) % 7] as DayOfWeek
    const next = hoursFor(hours, day)
    if (next)
      return { kind: 'closed', nextDay: day, opensAt: next.startTime, isTomorrow: offset === 1 }
  }
  return { kind: 'unknown' }
}

export function describeOpenStatus(status: OpenStatus): string {
  switch (status.kind) {
    case 'open':
      return `Otvoreno do ${status.closesAt}`
    case 'opens-later-today':
      return `Danas otvaramo u ${status.opensAt}`
    case 'closed':
      return status.isTomorrow
        ? `Zatvoreno. Otvaramo sutra u ${status.opensAt}`
        : `Zatvoreno. Otvaramo u ${DAY_NAMES[status.nextDay].accusative} u ${status.opensAt}`
    case 'unknown':
      return 'Radno vreme nije objavljeno'
  }
}

/** Opseg ose u celim satima, npr. 09:00–20:00 → { from: 540, to: 1200 }. */
export function getAxisRange(hours: SalonWorkingHours[]) {
  const open = hours.filter((h) => h.isOpen)
  if (open.length === 0) return { from: 9 * 60, to: 17 * 60 }
  const from = Math.min(...open.map((h) => minutesOf(h.startTime)))
  const to = Math.max(...open.map((h) => minutesOf(h.endTime)))
  return { from: Math.floor(from / 60) * 60, to: Math.ceil(to / 60) * 60 }
}
