import { describe, expect, it } from 'vitest'
import { cn } from './cn'

describe('cn', () => {
  it('merges conflicting custom radius classes', () => {
    expect(cn('rounded-card', 'rounded-full')).toBe('rounded-full')
  })

  it('drops falsy values', () => {
    expect(cn('bg-surface', false && 'bg-sunken', undefined)).toBe('bg-surface')
  })
})
