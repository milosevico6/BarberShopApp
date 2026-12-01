import { describe, expect, it } from 'vitest'
import { homeForRole, safeNextPath } from './store'

describe('safeNextPath', () => {
  it.each([
    ['/zakazi', '/zakazi'],
    ['/admin/termini?x=1', '/admin/termini?x=1'],
    ['//evil.example', null],
    ['https://evil.example', null],
    ['', null],
    [null, null],
  ])('%s → %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected)
  })
})

describe('homeForRole', () => {
  it('sends each role to its own start page', () => {
    expect(homeForRole('Client')).toBe('/moji-termini')
    expect(homeForRole('Barber')).toBe('/raspored')
    expect(homeForRole('Admin')).toBe('/admin/termini')
  })
})
