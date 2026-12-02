import { describe, expect, it } from 'vitest'
import { formatAttributeValue } from './attribute-value'

const nb = (s: string) => s.replace(/ /g, ' ')
const bool = { valueType: 'bool' as const }

describe('formatAttributeValue', () => {
  it('formats booleans with an optional detail', () => {
    expect(formatAttributeValue(bool, true, null)).toBe('Áno')
    expect(formatAttributeValue(bool, true, 'Na požiadanie')).toBe('Na požiadanie')
    expect(formatAttributeValue(bool, false, null)).toBe('Nie')
    expect(formatAttributeValue(bool, false, 'Žiadny')).toBe('Nie, žiadny')
    expect(formatAttributeValue(bool, null, null)).toBe('Nevieme')
  })

  it('formats numbers with units, hours and kilometres', () => {
    expect(nb(formatAttributeValue({ valueType: 'number', unit: '°C' }, 32, null))).toBe('32 °C')
    expect(nb(formatAttributeValue({ valueType: 'number', unit: 'min autom' }, 18, 'Poprad'))).toBe('Poprad, 18 min autom')
    expect(formatAttributeValue({ valueType: 'number', unit: 'h' }, 7, null)).toBe('7.00')
    expect(formatAttributeValue({ valueType: 'number', unit: 'h' }, 7.5, null)).toBe('7.30')
    expect(nb(formatAttributeValue({ valueType: 'number', unit: 'm' }, 400, null))).toBe('400 m')
    expect(nb(formatAttributeValue({ valueType: 'number', unit: 'm' }, 1500, null))).toBe('1,5 km')
    expect(formatAttributeValue({ valueType: 'number' }, 3, null)).toBe('3')
  })

  it('formats enums and text', () => {
    const e = { valueType: 'enum' as const, enumOptions: [{ value: 'daily', label: 'Denne' }] }
    expect(formatAttributeValue(e, 'daily', '3 animátori')).toBe('Denne, 3 animátori')
    expect(formatAttributeValue(e, 'daily', null)).toBe('Denne')
    expect(formatAttributeValue(e, 'other', null)).toBe('other')
    expect(formatAttributeValue({ valueType: 'text' }, 'Poznámka', null)).toBe('Poznámka')
  })
})
