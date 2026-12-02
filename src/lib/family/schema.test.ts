import { describe, expect, it } from 'vitest'
import { familySchema } from './schema'

const schema = familySchema({ year: 2026, month: 9 })

describe('familySchema', () => {
  it('accepts children born up to this month and an optional city', () => {
    const r = schema.parse({ children: [{ birthYear: 2026, birthMonth: 9 }, { birthYear: 2022, birthMonth: 5 }], homeCity: ' Žilina ' })
    expect(r.homeCity).toBe('Žilina')
    expect(schema.parse({ children: [], homeCity: '' }).homeCity).toBeNull()
  })

  it('rejects future births, adults and too many children', () => {
    expect(schema.safeParse({ children: [{ birthYear: 2026, birthMonth: 10 }], homeCity: null }).success).toBe(false)
    expect(schema.safeParse({ children: [{ birthYear: 2007, birthMonth: 1 }], homeCity: null }).success).toBe(false)
    expect(schema.safeParse({ children: Array(9).fill({ birthYear: 2020, birthMonth: 1 }), homeCity: null }).success).toBe(false)
  })
})
