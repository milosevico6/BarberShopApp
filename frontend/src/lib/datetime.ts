import { srLatn } from 'date-fns/locale'
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'

/** Zona salona. Backend šalje i prima UTC; prikaz je uvek u ovoj zoni. */
export const SALON_TIME_ZONE = 'Europe/Belgrade'

export type DayOfWeek =
  'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'

/** Redosled u Srbiji: nedelja počinje ponedeljkom. */
export const WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

export const DAY_NAMES: Record<DayOfWeek, { long: string; short: string; accusative: string }> = {
  Monday: { long: 'Ponedeljak', short: 'Pon', accusative: 'ponedeljak' },
  Tuesday: { long: 'Utorak', short: 'Uto', accusative: 'utorak' },
  Wednesday: { long: 'Sreda', short: 'Sre', accusative: 'sredu' },
  Thursday: { long: 'Četvrtak', short: 'Čet', accusative: 'četvrtak' },
  Friday: { long: 'Petak', short: 'Pet', accusative: 'petak' },
  Saturday: { long: 'Subota', short: 'Sub', accusative: 'subotu' },
  Sunday: { long: 'Nedelja', short: 'Ned', accusative: 'nedelju' },
}

/** "09:00" → 540 */
export function minutesOf(time: string): number {
  const [h = '0', m = '0'] = time.split(':')
  return Number(h) * 60 + Number(m)
}

/** Dan u nedelji i minuti od ponoći, u zoni salona. */
export function salonNow(now: Date = new Date(), timeZone = SALON_TIME_ZONE) {
  const isoDay = Number(formatInTimeZone(now, timeZone, 'i')) // 1 = ponedeljak … 7 = nedelja
  const minutes = minutesOf(formatInTimeZone(now, timeZone, 'HH:mm'))
  return { day: WEEK[isoDay - 1] as DayOfWeek, minutes }
}

// --- Formatiranje i račun sa datumima ---------------------------------------
// "Datum" je uvek lokalni datum salona kao string "YYYY-MM-DD" (isto kao ?date= u API-ju);
// trenuci (startsAt, endsAt) su ISO 8601 u UTC-u.

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Formatira trenutak u zoni salona (date-fns obrazac, srpski latinica). */
export function formatSalon(value: string | Date, pattern: string, timeZone = SALON_TIME_ZONE) {
  return formatInTimeZone(value, timeZone, pattern, { locale: srLatn })
}

/** "14:30" */
export const formatTime = (value: string | Date) => formatSalon(value, 'HH:mm')

/** "Utorak, 20. oktobar" */
export const formatDayLong = (value: string | Date) =>
  capitalize(formatSalon(value, 'EEEE, d. MMMM'))

/** "20. 10. 2026." */
export const formatDateShort = (value: string | Date) => formatSalon(value, 'd. M. yyyy.')

/** Lokalni datum salona za dati trenutak (podrazumevano: danas). */
export function salonDate(value: string | Date = new Date()): string {
  return formatSalon(value, 'yyyy-MM-dd')
}

function atNoonUtc(date: string) {
  return new Date(`${date}T12:00:00Z`)
}

export function addDays(date: string, days: number): string {
  const d = atNoonUtc(date)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Formatira "YYYY-MM-DD" bez pomeranja zone, npr. "Utorak, 20. oktobar". */
export function formatDate(date: string, pattern = 'EEEE, d. MMMM'): string {
  return capitalize(formatInTimeZone(atNoonUtc(date), 'UTC', pattern, { locale: srLatn }))
}

export function dayOfWeekOf(date: string): DayOfWeek {
  const isoDay = Number(formatInTimeZone(atNoonUtc(date), 'UTC', 'i'))
  return WEEK[isoDay - 1] as DayOfWeek
}

/** Ponedeljak nedelje u kojoj je dati datum. */
export function startOfWeek(date: string): string {
  return addDays(date, -WEEK.indexOf(dayOfWeekOf(date)))
}

/** Lokalno vreme salona ("2026-10-20", "09:00") → ISO u UTC-u. */
export function salonLocalToUtc(date: string, time: string): string {
  return fromZonedTime(`${date}T${time}:00`, SALON_TIME_ZONE).toISOString()
}

const priceFormat = new Intl.NumberFormat('sr-Latn-RS', { maximumFractionDigits: 0 })

/** "1.200 RSD" */
export function formatPrice(amount: number): string {
  return `${priceFormat.format(amount)} RSD`
}

/** "45 min", "1 h", "1 h 30 min" */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}
