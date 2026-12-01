import { describe, expect, it } from 'vitest'
import {
  addDays,
  dayOfWeekOf,
  formatDate,
  formatDayLong,
  formatDuration,
  formatTime,
  salonDate,
  salonLocalToUtc,
  startOfWeek,
} from './datetime'

describe('datetime (zona salona: Europe/Belgrade)', () => {
  it('prikazuje UTC trenutak u vremenu salona, leti i zimi', () => {
    expect(formatTime('2026-10-20T07:00:00Z')).toBe('09:00') // letnje računanje, UTC+2
    expect(formatTime('2026-11-10T08:00:00Z')).toBe('09:00') // zimsko računanje, UTC+1
    expect(formatDayLong('2026-10-20T07:00:00Z')).toBe('Utorak, 20. oktobar')
  })

  it('određuje lokalni datum salona i oko ponoći', () => {
    expect(salonDate('2026-10-20T21:59:00Z')).toBe('2026-10-20')
    expect(salonDate('2026-10-20T22:00:00Z')).toBe('2026-10-21')
  })

  it('pretvara lokalno vreme salona u UTC', () => {
    expect(salonLocalToUtc('2026-10-20', '09:00')).toBe('2026-10-20T07:00:00.000Z')
    expect(salonLocalToUtc('2026-11-10', '09:00')).toBe('2026-11-10T08:00:00.000Z')
  })

  it('računa sa datumima bez pomeranja zbog zone', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26') // dan pomeranja sata
    expect(dayOfWeekOf('2026-10-20')).toBe('Tuesday')
    expect(startOfWeek('2026-10-25')).toBe('2026-10-19') // nedelja → ponedeljak iste nedelje
    expect(formatDate('2026-10-20')).toBe('Utorak, 20. oktobar')
  })

  it('formatira trajanje', () => {
    expect(formatDuration(45)).toBe('45 min')
    expect(formatDuration(60)).toBe('1 h')
    expect(formatDuration(90)).toBe('1 h 30 min')
  })
})
