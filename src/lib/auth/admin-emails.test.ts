import { describe, expect, it } from 'vitest'
import { isAdminEmail, parseAdminEmails } from './admin-emails'

describe('ADMIN_EMAILS', () => {
  it('parses comma, semicolon and space separated lists case-insensitively', () => {
    expect([...parseAdminEmails(' A@x.sk, b@y.sk;c@z.sk  nope ')]).toEqual(['a@x.sk', 'b@y.sk', 'c@z.sk'])
    expect(parseAdminEmails(undefined).size).toBe(0)
  })
  it('matches exact addresses only', () => {
    expect(isAdminEmail('A@X.sk', 'a@x.sk')).toBe(true)
    expect(isAdminEmail('a@x.sk.evil.com', 'a@x.sk')).toBe(false)
    expect(isAdminEmail(null, 'a@x.sk')).toBe(false)
    expect(isAdminEmail('a@x.sk', '')).toBe(false)
  })
})
