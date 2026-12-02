import { describe, expect, it } from 'vitest'
import { ageBandForAge, ageOnDate, familyAges, familyBands, parseIsoDate } from './age'

describe('parseIsoDate', () => {
  it('parses a calendar date', () => {
    expect(parseIsoDate('2027-07-12')).toEqual({ year: 2027, month: 7, day: 12 })
  })

  it('rejects malformed and impossible dates', () => {
    expect(() => parseIsoDate('12. 7. 2027')).toThrow(/expected YYYY-MM-DD/)
    expect(() => parseIsoDate('2027-02-30')).toThrow(/Invalid date/)
  })
})

describe('ageOnDate', () => {
  const born = { birthYear: 2022, birthMonth: 5 }

  it('counts completed years, assuming a birthday on the 1st of the month', () => {
    expect(ageOnDate(born, '2026-04-30')).toBe(3)
    expect(ageOnDate(born, '2026-05-01')).toBe(4)
    expect(ageOnDate(born, '2026-09-27')).toBe(4)
  })

  it('returns 0 in the birth month and null before birth', () => {
    expect(ageOnDate(born, '2022-05-15')).toBe(0)
    expect(ageOnDate(born, '2022-04-30')).toBeNull()
  })
})

describe('ageBandForAge', () => {
  it.each([
    [0, '0-2'],
    [2, '0-2'],
    [3, '3-6'],
    [6, '3-6'],
    [7, '7-12'],
    [12, '7-12'],
    [13, '13+'],
    [17, '13+'],
  ] as const)('age %i → %s', (age, band) => {
    expect(ageBandForAge(age)).toBe(band)
  })

  it('rejects negative or fractional ages', () => {
    expect(() => ageBandForAge(-1)).toThrow()
    expect(() => ageBandForAge(2.5)).toThrow()
  })
})

describe('family helpers', () => {
  it('returns distinct bands in canonical order', () => {
    expect(familyBands([14, 1, 4, 2])).toEqual(['0-2', '3-6', '13+'])
    expect(familyBands([])).toEqual([])
  })

  it('computes ages on a date and skips unborn children', () => {
    const kids = [
      { birthYear: 2025, birthMonth: 3 },
      { birthYear: 2022, birthMonth: 5 },
      { birthYear: 2027, birthMonth: 1 },
    ]
    expect(familyAges(kids, '2026-09-27')).toEqual([1, 4])
  })
})
