import { DAY_NAMES, WEEK, minutesOf, type DayOfWeek } from '@/lib/datetime'
import { cn } from '@/lib/utils'
import { getAxisRange } from '../hours'
import type { SalonWorkingHours } from '../types'

type Props = {
  hours: SalonWorkingHours[]
  today: DayOfWeek
  /** Minuti od ponoći u zoni salona — crta "sada" na današnjem redu. */
  nowMinutes: number
  slotMinutes?: number
}

/**
 * Radno vreme kao lenjir: svaki podeok je jedan slot (15 min), veći podeok je pun sat.
 * Tekst desno je pravi sadržaj; traka je samo vizuelni prikaz istog podatka.
 */
export function WeeklyHours({ hours, today, nowMinutes, slotMinutes = 15 }: Props) {
  const { from, to } = getAxisRange(hours)
  const span = to - from
  const pct = (minutes: number) => `${((minutes - from) / span) * 100}%`

  const hourMarks: number[] = []
  for (let m = from; m <= to; m += 60) hourMarks.push(m)

  // Podeoci kao CSS pozadina: tanka linija na svakih `slotMinutes`, deblja na svaki sat.
  const slotWidth = (slotMinutes / span) * 100
  const hourWidth = (60 / span) * 100
  const ticks = {
    backgroundImage: [
      `repeating-linear-gradient(to right, var(--chrome) 0 1px, transparent 1px ${hourWidth}%)`,
      `repeating-linear-gradient(to right, var(--chrome-soft) 0 1px, transparent 1px ${slotWidth}%)`,
    ].join(','),
  }

  return (
    <div>
      <ul className="grid gap-1.5">
        {WEEK.map((day) => {
          const entry = hours.find((h) => h.dayOfWeek === day)
          const isOpen = entry?.isOpen ?? false
          const isToday = day === today
          const start = entry ? minutesOf(entry.startTime) : 0
          const end = entry ? minutesOf(entry.endTime) : 0
          const showNow = isToday && isOpen && nowMinutes >= from && nowMinutes <= to

          return (
            <li
              key={day}
              className={cn(
                'grid grid-cols-[3.25rem_1fr_6.5rem] items-center gap-3 rounded-control px-2 py-1.5 sm:grid-cols-[7rem_1fr_7rem]',
                isToday && 'bg-foam',
              )}
              aria-current={isToday ? 'date' : undefined}
            >
              <span className={cn('text-sm', isToday ? 'font-semibold' : 'text-ink-muted')}>
                <span className="sm:hidden">{DAY_NAMES[day].short}</span>
                <span className="hidden sm:inline">{DAY_NAMES[day].long}</span>
                {isToday && <span className="sr-only"> (danas)</span>}
              </span>

              <div className="relative h-5" style={ticks} aria-hidden="true">
                {isOpen && (
                  <div
                    className={cn(
                      'absolute inset-y-1 rounded-[2px]',
                      isToday ? 'bg-accent' : 'bg-bar',
                    )}
                    style={{ left: pct(start), width: `calc(${pct(end)} - ${pct(start)})` }}
                  />
                )}
                {showNow && (
                  <div
                    className="absolute -inset-y-0.5 w-0.5 bg-leather"
                    style={{ left: pct(nowMinutes) }}
                  />
                )}
              </div>

              <span
                className={cn(
                  'text-right text-sm tabular-nums',
                  isOpen ? (isToday ? 'font-semibold' : '') : 'text-ink-muted',
                )}
              >
                {isOpen && entry ? `${entry.startTime}–${entry.endTime}` : 'zatvoreno'}
              </span>
            </li>
          )
        })}
      </ul>

      <div
        className="mt-1 grid grid-cols-[3.25rem_1fr_6.5rem] gap-3 px-2 sm:grid-cols-[7rem_1fr_7rem]"
        aria-hidden="true"
      >
        <span />
        <div className="relative h-4 text-[0.6875rem] text-ink-muted tabular-nums">
          {hourMarks.map((m, i) => (
            // Na uskom ekranu prikazujemo svaki drugi sat.
            <span
              key={m}
              className={cn('absolute -translate-x-1/2', i % 2 === 1 && 'max-sm:hidden')}
              style={{ left: pct(m) }}
            >
              {String(m / 60).padStart(2, '0')}
            </span>
          ))}
        </div>
        <span />
      </div>
    </div>
  )
}
