import { describe, expect, it } from 'vitest'
import { groupSlots } from './slots'

const slot = (startsAt: string) => ({ startsAt, barberIds: ['b1'] })

describe('groupSlots', () => {
  it('deli termine po delu dana u vremenu salona i izostavlja prazne grupe', () => {
    // 20. 10. 2026. je UTC+2: 09:45Z = 11:45, 10:00Z = 12:00, 15:00Z = 17:00.
    const groups = groupSlots([
      slot('2026-10-20T09:45:00Z'),
      slot('2026-10-20T10:00:00Z'),
      slot('2026-10-20T15:00:00Z'),
    ])

    expect(groups.map((g) => [g.label, g.slots.length])).toEqual([
      ['Pre podne', 1],
      ['Posle podne', 1],
      ['Veče', 1],
    ])
    expect(groupSlots([slot('2026-10-20T07:00:00Z')]).map((g) => g.label)).toEqual(['Pre podne'])
  })
})
