import { describe, expect, it } from 'vitest'
import { ageWord, formatDate, formatDateRange, formatEur, hotelCount, kidsText, nightsText, placeText, plural } from './sk'

const nb = (s: string) => s.replace(/ /g, ' ')

describe('Slovak formatting', () => {
  it('formats euros with a space before the currency', () => {
    expect(nb(formatEur(129))).toBe('129 €')
    expect(nb(formatEur(1.5))).toBe('1,50 €')
    expect(nb(formatEur(1240))).toBe('1 240 €')
  })

  it('formats dates and ranges', () => {
    expect(nb(formatDate('2026-09-03'))).toBe('3. 9. 2026')
    expect(nb(formatDateRange('2027-07-12', '2027-07-15'))).toBe('12.–15. 7.')
    expect(nb(formatDateRange('2027-06-30', '2027-07-02'))).toBe('30. 6.–2. 7.')
  })

  it('uses Slovak plural forms', () => {
    expect(plural(1, 'a', 'b', 'c')).toBe('a')
    expect(plural(3, 'a', 'b', 'c')).toBe('b')
    expect(plural(0, 'a', 'b', 'c')).toBe('c')
    expect(ageWord(1)).toBe('rok')
    expect(ageWord(4)).toBe('roky')
    expect(ageWord(7)).toBe('rokov')
    expect(nb(hotelCount(168))).toBe('168 hotelov')
    expect(nightsText(3)).toBe('3 noci')
    expect(nightsText(5)).toBe('5 nocí')
  })

  it('describes children and places', () => {
    expect(kidsText([1, 4])).toBe('deti 1 a 4')
    expect(kidsText([2, 5, 9])).toBe('deti 2, 5 a 9')
    expect(kidsText([6])).toBe('dieťa 6')
    expect(kidsText([])).toBe('bez detí')
    expect(placeText('Ždiar', null, 'chata')).toBe('Ždiar · chata')
    expect(placeText('Bojnice', 4, 'hotel')).toBe('Bojnice · 4★')
  })
})
