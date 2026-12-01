import { Input } from '@/components/ui/input'
import { DAY_NAMES, WEEK, type DayOfWeek } from '@/lib/datetime'

export type DayHours = {
  dayOfWeek: DayOfWeek
  startTime: string
  endTime: string
  enabled: boolean
}

/** Popunjava svih 7 dana (ponedeljak prvi); dani kojih nema postaju neradni. */
export function toWeek(days: DayHours[]): DayHours[] {
  return WEEK.map(
    (dayOfWeek) =>
      days.find((d) => d.dayOfWeek === dayOfWeek) ?? {
        dayOfWeek,
        startTime: '09:00',
        endTime: '17:00',
        enabled: false,
      },
  )
}

/** Poruka o grešci ili null ako je raspored ispravan. */
export function validateWeek(days: DayHours[]): string | null {
  const invalid = days.find(
    (d) => d.enabled && !(d.startTime && d.endTime && d.startTime < d.endTime),
  )
  return invalid
    ? `${DAY_NAMES[invalid.dayOfWeek].long}: kraj radnog vremena mora biti posle početka.`
    : null
}

/** Nedeljni raspored: za svaki dan "radi / ne radi" i jedan interval. Koristi se za salon i za frizere. */
export function WeeklyHoursEditor({
  value,
  onChange,
  enabledLabel,
}: {
  value: DayHours[]
  onChange: (next: DayHours[]) => void
  /** Npr. "Otvoreno" (salon) ili "Radi" (frizer). */
  enabledLabel: string
}) {
  const patch = (dayOfWeek: DayOfWeek, changes: Partial<DayHours>) =>
    onChange(value.map((d) => (d.dayOfWeek === dayOfWeek ? { ...d, ...changes } : d)))

  return (
    <ul className="divide-y divide-chrome border-y border-chrome">
      {value.map((day) => {
        const name = DAY_NAMES[day.dayOfWeek].long
        return (
          <li
            key={day.dayOfWeek}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[9rem_8rem_1fr]"
          >
            <span className="font-medium">{name}</span>
            <label className="flex items-center gap-2 text-[0.9375rem]">
              <input
                type="checkbox"
                className="size-4.5 accent-accent"
                checked={day.enabled}
                onChange={(e) => patch(day.dayOfWeek, { enabled: e.target.checked })}
              />
              {enabledLabel}
              <span className="sr-only">: {name}</span>
            </label>
            <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
              <Input
                type="time"
                step={900}
                aria-label={`${name}: početak`}
                className="w-32"
                disabled={!day.enabled}
                value={day.enabled ? day.startTime : ''}
                onChange={(e) => patch(day.dayOfWeek, { startTime: e.target.value })}
              />
              <span aria-hidden="true">–</span>
              <Input
                type="time"
                step={900}
                aria-label={`${name}: kraj`}
                className="w-32"
                disabled={!day.enabled}
                value={day.enabled ? day.endTime : ''}
                onChange={(e) => patch(day.dayOfWeek, { endTime: e.target.value })}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
