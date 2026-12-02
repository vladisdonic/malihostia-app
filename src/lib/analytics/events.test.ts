import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

describe('isBot', async () => {
  const { isBot } = await import('./events')
  it('filters crawlers and empty agents', () => {
    expect(isBot(null)).toBe(true)
    expect(isBot('Googlebot/2.1')).toBe(true)
    expect(isBot('Mozilla/5.0 (compatible; bingbot/2.0)')).toBe(true)
    expect(isBot('HeadlessChrome/140')).toBe(true)
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Safari/605.1.15')).toBe(false)
  })
})


describe('daily session hash', () => {
  afterEach(() => vi.useRealTimers())
  it('rotates at Slovak midnight and stays stable over UTC midnight', async () => {
    const { sessionHash } = await import('./events')
    const req = new Request('http://localhost', { headers: { 'user-agent': 'Safari', 'x-forwarded-for': '192.0.2.1' } })
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-28T21:59:00Z'))
    const before = sessionHash(req)
    vi.setSystemTime(new Date('2026-09-28T22:01:00Z'))
    const after = sessionHash(req)
    expect(after).not.toBe(before)
    vi.setSystemTime(new Date('2026-09-29T00:01:00Z'))
    expect(sessionHash(req)).toBe(after)
  })
})
