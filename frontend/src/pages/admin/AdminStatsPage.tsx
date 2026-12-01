import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { FormField } from '@/components/ui/form-field'
import { FullPageSpinner } from '@/components/ui/spinner'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/states'
import { useStatsSummary, type StatsSummary } from '@/features/stats/api'
import { addDays, formatDate, formatPrice, salonDate } from '@/lib/datetime'
import { cn } from '@/lib/utils'

const PRESETS = [
  { days: 7, label: '7 dana' },
  { days: 30, label: '30 dana' },
  { days: 90, label: '90 dana' },
]

type DayRow = { date: string; label: string; revenue: number; completed: number }

/** Svi dani perioda (i oni bez termina), da osa vremena bude ravnomerna. */
function toDayRows(stats: StatsSummary): DayRow[] {
  const byDate = new Map(stats.byDay.map((d) => [d.date, d]))
  const rows: DayRow[] = []
  for (let date = stats.from; date <= stats.to; date = addDays(date, 1)) {
    const day = byDate.get(date)
    rows.push({
      date,
      label: formatDate(date, 'd. M.'),
      revenue: day?.revenue ?? 0,
      completed: day?.completed ?? 0,
    })
  }
  return rows
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="grid gap-1 rounded-panel border border-chrome bg-surface p-4">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="font-sign text-4xl leading-none font-bold tabular-nums">{value}</dd>
      {hint && <dd className="text-sm text-ink-muted">{hint}</dd>}
    </div>
  )
}

function RevenueTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: { payload: DayRow }[]
}) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="rounded-control border border-chrome bg-surface px-3 py-2 text-sm text-ink">
      <p className="font-medium">{formatDate(row.date)}</p>
      <p className="tabular-nums">{formatPrice(row.revenue)}</p>
      <p className="text-ink-muted">Završenih termina: {row.completed}</p>
    </div>
  )
}

export function AdminStatsPage() {
  const today = salonDate()
  const [range, setRange] = useState({ from: addDays(today, -29), to: today })
  const stats = useStatsSummary(range)

  const presetDays =
    range.to === today
      ? PRESETS.find((p) => addDays(today, -(p.days - 1)) === range.from)?.days
      : undefined

  return (
    <div className="grid max-w-5xl gap-8">
      <PageHeader
        title="Statistika"
        intro="Prihod je zbir cena završenih termina u izabranom periodu."
      />

      <div className="flex flex-wrap items-end gap-4">
        <div
          role="group"
          aria-label="Period"
          className="flex rounded-control border border-chrome p-0.5"
        >
          {PRESETS.map((preset) => (
            <button
              key={preset.days}
              type="button"
              aria-pressed={presetDays === preset.days}
              onClick={() => setRange({ from: addDays(today, -(preset.days - 1)), to: today })}
              className={cn(
                'rounded-[4px] px-3 py-1.5 text-sm font-medium transition-colors',
                presetDays === preset.days
                  ? 'bg-accent text-accent-ink'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <FormField
          label="Od"
          type="date"
          value={range.from}
          max={range.to}
          onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })}
        />
        <FormField
          label="Do"
          type="date"
          value={range.to}
          min={range.from}
          onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })}
        />
      </div>

      {stats.isPending ? (
        <FullPageSpinner />
      ) : stats.isError ? (
        <LoadError error={stats.error} onRetry={() => void stats.refetch()} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Prihod" value={formatPrice(stats.data.revenue)} />
            <Tile
              label="Završeni termini"
              value={String(stats.data.completed)}
              hint={`od ukupno ${stats.data.totalAppointments}`}
            />
            <Tile label="Otkazani" value={String(stats.data.cancelled)} />
            <Tile
              label="Nisu došli"
              value={String(stats.data.noShow)}
              hint={`predstojećih: ${stats.data.upcoming}`}
            />
          </dl>

          {stats.data.totalAppointments === 0 ? (
            <EmptyState title="Nema termina u izabranom periodu">
              Izaberite duži ili drugi period.
            </EmptyState>
          ) : (
            <>
              <section aria-labelledby="revenue-title" className="grid gap-3">
                <h2 id="revenue-title" className="text-3xl font-bold">
                  Prihod po danima (RSD)
                </h2>
                <div
                  className="h-72 text-xs"
                  role="img"
                  aria-label="Stubičasti grafikon prihoda po danima; iste vrednosti su u tabeli ispod."
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={toDayRows(stats.data)}
                      margin={{ top: 8, right: 8, bottom: 0, left: 8 }}
                      barCategoryGap={2}
                    >
                      <CartesianGrid vertical={false} stroke="var(--chrome-soft)" />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={{ stroke: 'var(--chrome)' }}
                        tick={{ fill: 'var(--ink-muted)' }}
                        minTickGap={24}
                      />
                      <YAxis
                        width={56}
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: 'var(--ink-muted)' }}
                        tickFormatter={(value: number) =>
                          new Intl.NumberFormat('sr-Latn-RS').format(value)
                        }
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--chrome-soft)' }}
                        content={<RevenueTooltip />}
                      />
                      <Bar
                        dataKey="revenue"
                        fill="var(--accent)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={28}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <details className="text-[0.9375rem]">
                  <summary className="w-fit cursor-pointer text-accent">
                    Prikažite kao tabelu
                  </summary>
                  <table className="mt-3 w-full max-w-md border-collapse text-left tabular-nums">
                    <thead>
                      <tr className="border-b border-chrome text-sm text-ink-muted">
                        <th className="py-2 font-medium">Dan</th>
                        <th className="py-2 text-right font-medium">Završeni</th>
                        <th className="py-2 text-right font-medium">Prihod</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.data.byDay.map((day) => (
                        <tr key={day.date} className="border-b border-chrome-soft">
                          <td className="py-2">{formatDate(day.date, 'd. M. yyyy.')}</td>
                          <td className="py-2 text-right">{day.completed}</td>
                          <td className="py-2 text-right">{formatPrice(day.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
              </section>

              <section aria-labelledby="barbers-title" className="grid gap-3">
                <h2 id="barbers-title" className="text-3xl font-bold">
                  Po frizeru
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left tabular-nums">
                    <thead>
                      <tr className="border-b border-chrome text-sm text-ink-muted">
                        <th className="py-2 font-medium">Frizer</th>
                        <th className="py-2 text-right font-medium">Termini</th>
                        <th className="py-2 text-right font-medium">Završeni</th>
                        <th className="py-2 text-right font-medium">Prihod</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.data.byBarber.map((barber) => (
                        <tr key={barber.barberId} className="border-b border-chrome-soft">
                          <td className="py-2.5 font-medium">
                            {barber.firstName} {barber.lastName}
                          </td>
                          <td className="py-2.5 text-right">{barber.totalAppointments}</td>
                          <td className="py-2.5 text-right">{barber.completed}</td>
                          <td className="py-2.5 text-right">{formatPrice(barber.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
