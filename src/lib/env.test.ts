import { describe, expect, it } from 'vitest'
import { parsePublicEnv, parseServerEnv, requireValue } from './env'

describe('parsePublicEnv', () => {
  it('defaults the site URL and treats empty strings as unset', () => {
    const env = parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '  ' })
    expect(env.NEXT_PUBLIC_SITE_URL).toBe('http://localhost:3100')
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined()
    expect(env.NEXT_PUBLIC_SUPABASE_ANON_KEY).toBeUndefined()
  })

  it('rejects a malformed Supabase URL', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: 'not a url' })).toThrow()
  })
})

describe('parseServerEnv', () => {
  it('parses boolean flags', () => {
    expect(parseServerEnv({ MOCK_AI: 'true' }).MOCK_AI).toBe(true)
    expect(parseServerEnv({ MOCK_AI: 'false' }).MOCK_AI).toBe(false)
    expect(parseServerEnv({}).ENABLE_DEV_UI).toBe(false)
  })

  it('rejects an unknown flag value', () => {
    expect(() => parseServerEnv({ MOCK_AI: 'yes' })).toThrow()
  })
})

describe('requireValue', () => {
  it('returns present values and throws on missing ones', () => {
    expect(requireValue('x', 'X')).toBe('x')
    expect(() => requireValue(undefined, 'SUPABASE_SERVICE_ROLE_KEY')).toThrow(/SUPABASE_SERVICE_ROLE_KEY/)
  })
})
