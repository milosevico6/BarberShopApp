import { describe, expect, it } from 'vitest'
import { salonNow } from '@/lib/datetime'
import { salonFixture } from '@/mocks/data'
import { describeOpenStatus, getAxisRange, getOpenStatus } from './hours'

const hours = salonFixture.workingHours

describe('getOpenStatus', () => {
  it('is open during working hours', () => {
    const status = getOpenStatus(hours, { day: 'Monday', minutes: 10 * 60 })
    expect(describeOpenStatus(status)).toBe('Otvoreno do 20:00')
  })

  it('opens later today before opening time', () => {
    const status = getOpenStatus(hours, { day: 'Tuesday', minutes: 7 * 60 })
    expect(describeOpenStatus(status)).toBe('Danas otvaramo u 09:00')
  })

  it('closes exactly at closing time and points to tomorrow', () => {
    const status = getOpenStatus(hours, { day: 'Friday', minutes: 20 * 60 })
    expect(describeOpenStatus(status)).toBe('Zatvoreno. Otvaramo sutra u 09:00')
  })

  it('skips closed Sunday after Saturday closing', () => {
    const status = getOpenStatus(hours, { day: 'Saturday', minutes: 16 * 60 })
    expect(describeOpenStatus(status)).toBe('Zatvoreno. Otvaramo u ponedeljak u 09:00')
  })
})

describe('getAxisRange', () => {
  it('spans earliest opening to latest closing in whole hours', () => {
    expect(getAxisRange(hours)).toEqual({ from: 9 * 60, to: 20 * 60 })
  })
})

describe('salonNow', () => {
  it('converts UTC to Belgrade time, including daylight saving', () => {
    // 20. oktobar 2026 (utorak) 07:30 UTC = 09:30 u Beogradu (CEST, UTC+2)
    expect(salonNow(new Date('2026-10-20T07:30:00Z'))).toEqual({
      day: 'Tuesday',
      minutes: 9 * 60 + 30,
    })
    // 10. decembar 2026 (četvrtak) 07:30 UTC = 08:30 (CET, UTC+1)
    expect(salonNow(new Date('2026-12-10T07:30:00Z'))).toEqual({
      day: 'Thursday',
      minutes: 8 * 60 + 30,
    })
  })
})
