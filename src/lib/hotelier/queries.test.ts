import { describe, expect, it, vi } from 'vitest'

// Model the API's row cap: the result is incomplete unless the consumer
// requests subsequent ranges. Other dashboard reads have small fixtures.
const fixtures = vi.hoisted(() => ({ owner: 'owner', ranges: [] as number[], failPending: false }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/admin/rescore', () => ({ loadAttributesFresh: async () => [], hotelValues: async () => ({}) }))
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let columns = ''
      let countOnly = false
      let start = 0
      let end = 999
      let region = false
      const query = {
        select(c: string, options?: { head?: boolean }) { columns = c; countOnly = !!options?.head; return query },
        eq(key: string) { if (key === 'hotels.region_id') region = true; return query },
        neq() { return query }, is() { return query }, gte() { return query }, lte() { return query }, order() { return query },
        range(from: number, to: number) { start = from; end = to; fixtures.ranges.push(from); return query },
        maybeSingle() { return query },
        then(resolve: (value: unknown) => unknown) {
          if (table === 'hotels') {
            if (countOnly) return Promise.resolve(resolve({ count: 260, error: null }))
            if (columns.includes('region_id')) return Promise.resolve(resolve({ data: { id: 'own', claimed_by: fixtures.owner, region_id: 'region', name: 'Hotel', city: 'Test', website: null }, error: null }))
            return Promise.resolve(resolve({ data: [], error: null }))
          }
          if (table === 'hotel_scores') {
            const bands = ['0-2', '3-6', '7-12', '13+']
            const all = region
              ? Array.from({ length: 260 }, (_, i) => bands.map((age_band) => ({ hotel_id: `peer-${i}`, age_band, score: i < 130 ? 0 : 100 }))).flat()
              : bands.map((age_band) => ({ age_band, score: 40 }))
            return Promise.resolve(resolve({ data: all.slice(start, end + 1), error: null }))
          }
          return Promise.resolve(resolve({ data: [], error: table === 'hotel_edit_suggestions' && fixtures.failPending ? { message: 'pending unavailable' } : null }))
        },
      }
      return query
    },
  }),
}))
import { getHotelierDashboard } from './queries'

describe('hotelier dashboard reads', () => {
  it('uses every regional score beyond the 1000-row API limit', async () => {
    fixtures.ranges = []
    const dashboard = await getHotelierDashboard('own', 'owner', 30)
    expect(dashboard?.regionHotels).toBe(260)
    expect(dashboard?.bands.map((b) => b.median)).toEqual([50, 50, 50, 50])
    expect(dashboard?.bands.map((b) => b.peers)).toEqual([260, 260, 260, 260])
    expect(fixtures.ranges).toEqual([0, 500, 1000])
  })
  it('does not expose dashboard data to another owner', async () => {
    fixtures.ranges = []
    expect(await getHotelierDashboard('own', 'another-owner', 90)).toBeNull()
    expect(fixtures.ranges).toEqual([])
  })
  it('does not display an empty proposal queue when its query fails', async () => {
    fixtures.failPending = true
    try {
      await expect(getHotelierDashboard('own', 'owner', 30)).rejects.toThrow('pending unavailable')
    } finally {
      fixtures.failPending = false
    }
  })
})
