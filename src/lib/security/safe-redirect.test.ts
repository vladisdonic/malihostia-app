import { describe, expect, it } from 'vitest'
import { safeRedirect } from './safe-redirect'

describe('safeRedirect', () => {
  it('keeps same-site paths with query and hash', () => {
    expect(safeRedirect('/hotel/x?deti=1,4#recenzie')).toBe('/hotel/x?deti=1,4#recenzie')
    expect(safeRedirect('/ucet')).toBe('/ucet')
  })

  it.each(['https://evil.sk', '//evil.sk', '/\\evil.sk', 'javascript:alert(1)', 'ucet', '/\u0000x', '/ok\\..\\', ''])(
    'rejects %j',
    (bad) => {
      expect(safeRedirect(bad, '/ucet')).toBe('/ucet')
    },
  )

  it('falls back for missing values', () => {
    expect(safeRedirect(undefined)).toBe('/')
    expect(safeRedirect(null, '/x')).toBe('/x')
  })
})
