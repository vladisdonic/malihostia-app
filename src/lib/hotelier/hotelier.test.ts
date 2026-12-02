import { describe, expect, it } from 'vitest'
import type { AttributeDefinition } from '@/lib/domain/types'
import { emailMatchesWebsite, websiteHost } from './claim'
import { dataGaps } from './gaps'
import { compareWithRegion, fillDays, median, totals, weeks, windowStart } from './stats'

describe('claim by e-mail domain', () => {
  it('matches the website domain and its subdomains', () => {
    expect(emailMatchesWebsite('info@hotelchopok.sk', 'https://www.hotelchopok.sk/')).toBe(true)
    expect(emailMatchesWebsite('Recepcia@Mail.HotelChopok.sk', 'hotelchopok.sk')).toBe(true)
    expect(emailMatchesWebsite('jan@hotel.sk', 'https://booking.hotel.sk')).toBe(true)
  })
  it('rejects other domains, look-alikes and free mailboxes', () => {
    expect(emailMatchesWebsite('info@hotelchopok.sk.evil.com', 'https://www.hotelchopok.sk')).toBe(false)
    expect(emailMatchesWebsite('info@xhotelchopok.sk', 'https://hotelchopok.sk')).toBe(false)
    expect(emailMatchesWebsite('hotel.chopok@gmail.com', 'https://www.hotelchopok.sk')).toBe(false)
    expect(emailMatchesWebsite('a@b.sk', null)).toBe(false)
    expect(emailMatchesWebsite('nope', 'https://b.sk')).toBe(false)
    expect(websiteHost('not a url ::')).toBeNull()
  })
})

describe('data gaps', () => {
  const w = (n: number) => ({ '0-2': n, '3-6': n, '7-12': 0, '13+': 0 })
  const attrs = [
    { key: 'kids_pool', categoryKey: 'water', label: 'Detský bazén', valueType: 'bool', normalizer: { type: 'bool' }, weights: w(3) },
    { key: 'blackout', categoryKey: 'room', label: 'Zatemnenie', valueType: 'bool', normalizer: { type: 'bool' }, weights: w(1) },
    { key: 'playground', categoryKey: 'surroundings', label: 'Ihrisko', valueType: 'bool', normalizer: { type: 'bool' }, weights: w(2) },
    { key: 'note', categoryKey: 'surroundings', label: 'Poznámka', valueType: 'text', normalizer: { type: 'none' }, weights: { '0-2': 0, '3-6': 0, '7-12': 0, '13+': 0 } },
  ] as AttributeDefinition[]
  it('ranks unknown parameters by the possible score gain', () => {
    // A known weak spot (no playground) leaves room for improvement.
    const r = dataGaps(attrs, { playground: false })
    expect(r.known).toBe(1)
    expect(r.unknown).toBe(3)
    expect(r.gaps.map((g) => g.key).sort()).toEqual(['blackout', 'kids_pool'])
    expect(r.gaps[0].gain).toBeGreaterThanOrEqual(r.gaps[1].gain)
    expect(r.gaps.every((g) => g.gain > 0 && g.gainByBand['13+'] === 0)).toBe(true)
    expect(['0-2', '3-6']).toContain(r.gaps[0].band)
  })
  it('does not invent a zero baseline when no scored values exist', () => {
    expect(dataGaps(attrs, {}).gaps.every((g) => g.gain === 0)).toBe(true)
  })
  it('lists nothing once everything scored is known', () => {
    expect(dataGaps(attrs, { playground: true, kids_pool: false, blackout: true }).gaps).toEqual([])
    // Everything known is perfect: no score gain, but coverage still grows (heavier first).
    const coverageOnly = dataGaps(attrs, { playground: true }).gaps
    expect(coverageOnly.map((g) => [g.key, g.gain])).toEqual([
      ['kids_pool', 0],
      ['blackout', 0],
    ])
  })
  it('skips parameters that do not apply to the hotel', () => {
    const withRule = [
      ...attrs,
      { key: 'pool_heated', categoryKey: 'water', label: 'Vyhrievaný bazén', valueType: 'bool', normalizer: { type: 'bool' }, weights: w(2), appliesWhen: { attribute: 'kids_pool', equals: true } },
    ] as AttributeDefinition[]
    expect(dataGaps(withRule, { kids_pool: false }).gaps.map((g) => g.key)).not.toContain('pool_heated')
    // Unknown parent: still relevant.
    expect(dataGaps(withRule, {}).gaps.map((g) => g.key)).toContain('pool_heated')
  })
})

describe('dashboard stats', () => {
  it('fills missing days, sums and buckets weeks', () => {
    const from = windowStart('2026-09-28', 10)
    expect(from).toBe('2026-09-19')
    const days = fillDays([{ day: '2026-09-20', views: 5, saves: 1, outbound: 2 }, { day: '2026-09-28', views: 3, saves: 0, outbound: 1 }], from, '2026-09-28')
    expect(days).toHaveLength(10)
    expect(totals(days)).toEqual({ views: 8, saves: 1, outbound: 3 })
    const w = weeks(days)
    expect(w).toHaveLength(2)
    expect(w[0]).toEqual({ views: 3, saves: 0, outbound: 1, from: '2026-09-22', to: '2026-09-28' })
    expect(w[1].from).toBe('2026-09-19')
  })
  it('compares with the region median, ignoring hotels without a score', () => {
    expect(median([])).toBeNull()
    expect(median([3, 1, 2])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(3)
    const r = compareWithRegion({ '0-2': 90, '3-6': null, '7-12': 50, '13+': 40 }, [{ '0-2': 80, '3-6': 70, '7-12': null, '13+': 60 }, { '0-2': 60, '3-6': 50, '7-12': null, '13+': 40 }], ['0-2', '3-6', '7-12'])
    expect(r).toEqual([
      { band: '0-2', score: 90, median: 70, diff: 20, peers: 2 },
      { band: '3-6', score: null, median: 60, diff: null, peers: 2 },
      { band: '7-12', score: 50, median: null, diff: null, peers: 0 },
    ])
  })
})
