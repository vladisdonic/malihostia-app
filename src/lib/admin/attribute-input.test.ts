import { describe, expect, it } from 'vitest'
import { attributeInputValue, parseAttributeInput } from './attribute-input'

describe('parseAttributeInput', () => {
  it('treats empty as unknown', () => {
    expect(parseAttributeInput({ valueType: 'bool' }, '')).toEqual({ ok: true, value: null })
    expect(parseAttributeInput({ valueType: 'number' }, '  ')).toEqual({ ok: true, value: null })
    expect(parseAttributeInput({ valueType: 'text' }, undefined)).toEqual({ ok: true, value: null })
  })
  it('parses each type strictly', () => {
    expect(parseAttributeInput({ valueType: 'bool' }, 'true')).toEqual({ ok: true, value: true })
    expect(parseAttributeInput({ valueType: 'bool' }, 'false')).toEqual({ ok: true, value: false })
    expect(parseAttributeInput({ valueType: 'bool' }, 'áno')).toEqual({ ok: false })
    expect(parseAttributeInput({ valueType: 'number' }, '1 200,5')).toEqual({ ok: true, value: 1200.5 })
    expect(parseAttributeInput({ valueType: 'number' }, '-3')).toEqual({ ok: false })
    expect(parseAttributeInput({ valueType: 'number' }, 'veľa')).toEqual({ ok: false })
    const e = { valueType: 'enum' as const, enumOptions: [{ value: 'seasonal', label: 'Sezónne' }] }
    expect(parseAttributeInput(e, 'seasonal')).toEqual({ ok: true, value: 'seasonal' })
    expect(parseAttributeInput(e, 'daily')).toEqual({ ok: false })
    expect(parseAttributeInput({ valueType: 'enum' }, 'x')).toEqual({ ok: false })
    expect(parseAttributeInput({ valueType: 'text' }, ' Tatry ')).toEqual({ ok: true, value: 'Tatry' })
    expect(parseAttributeInput({ valueType: 'text' }, 'x'.repeat(301))).toEqual({ ok: false })
  })
  it('round-trips values to form strings', () => {
    expect(attributeInputValue(null)).toBe('')
    expect(attributeInputValue(undefined)).toBe('')
    expect(attributeInputValue(true)).toBe('true')
    expect(attributeInputValue(1.5)).toBe('1.5')
  })
})
