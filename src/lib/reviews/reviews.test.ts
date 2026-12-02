import { describe, expect, it } from 'vitest'
import type { AttributeDefinition } from '@/lib/domain/types'
import { consensus, decideAttribute } from './aggregate'
import { reviewSteps } from './questions'
import { grantsDue, nextGrantPeriod, rewardProgress } from './reward'
import { overallRating, reviewableMonths, reviewSubmissionSchema, reviewText } from './schema'

describe('review questions', () => {
  it('asks only bool attributes with a question, grouped by category', () => {
    const attrs = [
      { key: 'crib_free', categoryKey: 'room', valueType: 'bool', reviewQuestion: 'Postieľka?' },
      { key: 'kids_pool_temp', categoryKey: 'water', valueType: 'number', reviewQuestion: 'Teplota?' },
      { key: 'blackout', categoryKey: 'room', valueType: 'bool' },
    ] as AttributeDefinition[]
    const steps = reviewSteps(attrs)
    expect(steps).toHaveLength(8)
    expect(steps.find((s) => s.category === 'room')!.questions).toEqual([{ key: 'crib_free', text: 'Postieľka?' }])
    expect(steps.find((s) => s.category === 'water')!.questions).toEqual([])
  })
})

describe('submission', () => {
  const schema = reviewSubmissionSchema('2026-09-28', new Set(['crib_free']))
  const base = { hotelSlug: 'hotel-a', stayMonth: '2026-07', kidsAges: [1, 4], answers: { crib_free: 'yes' }, categoryRatings: { room: 5 }, liked: ' Super ', notFor: '', publishName: true, photos: [] }
  it('accepts a valid review', () => {
    expect(schema.safeParse(base).success).toBe(true)
  })
  it('rejects future or old stays, unknown questions, no ratings, bad photo paths', () => {
    expect(schema.safeParse({ ...base, stayMonth: '2026-10' }).success).toBe(false)
    expect(schema.safeParse({ ...base, stayMonth: '2024-01' }).success).toBe(false)
    expect(schema.safeParse({ ...base, answers: { pool: 'yes' } }).success).toBe(false)
    expect(schema.safeParse({ ...base, categoryRatings: {} }).success).toBe(false)
    expect(schema.safeParse({ ...base, categoryRatings: { room: 6 } }).success).toBe(false)
    expect(schema.safeParse({ ...base, photos: ['../x.webp'] }).success).toBe(false)
    expect(schema.safeParse({ ...base, kidsAges: [1, 2, 3, 4, 5, 6, 7] }).success).toBe(false)
  })
  it('lists the last 18 months including the current one', () => {
    const m = reviewableMonths('2026-01-15')
    expect(m[0]).toBe('2026-01')
    expect(m[1]).toBe('2025-12')
    expect(m).toHaveLength(18)
  })
  it('derives the overall rating and the public text', () => {
    expect(overallRating({ room: 5, food: 4 })).toBe(5)
    expect(overallRating({ room: 2, food: 3, water: 3 })).toBe(3)
    expect(overallRating({})).toBe(3)
    expect(reviewText('Pekné.', ' Pre tínedžerov. ')).toBe('Pekné.\n\nPre koho nie je: Pre tínedžerov.')
    expect(reviewText('', '')).toBeNull()
  })
})

describe('aggregation into parameters', () => {
  const unknown = null
  const parents = { value: false, source: 'parents' as const, verification: 'parents_reported' as const, reportsCount: 3 }
  const hotel = { value: true, source: 'hotel' as const, verification: 'hotel_claimed' as const, reportsCount: 0 }
  const editor = { value: true, source: 'editor' as const, verification: 'verified' as const, reportsCount: 0 }

  it('needs 3 agreeing answers and a 2/3 majority', () => {
    expect(consensus([true, true])).toBeNull()
    expect(consensus([true, true, true])).toEqual({ value: true, agreeing: 3 })
    expect(consensus([true, true, true, false, false])).toBeNull()
    expect(consensus([false, false, false, true])).toEqual({ value: false, agreeing: 3 })
    expect(consensus([true, true, true, false, false, false])).toBeNull()
  })

  it('fills unknown values and updates values that came from parents', () => {
    expect(decideAttribute([true, true, true], unknown)).toEqual({ action: 'set', value: true, verification: 'parents_reported', reportsCount: 3 })
    expect(decideAttribute([true, true, true], { ...hotel, value: null, verification: 'unknown' })).toMatchObject({ action: 'set' })
    expect(decideAttribute([true, true, true, true], parents)).toEqual({ action: 'set', value: true, verification: 'parents_reported', reportsCount: 4 })
    expect(decideAttribute([false, false, false], parents)).toEqual({ action: 'none' })
  })

  it('never overwrites editor, hotel or website values; disagreement becomes a report', () => {
    expect(decideAttribute([false, false, false], editor)).toEqual({ action: 'report', value: false, agreeing: 3, total: 3 })
    expect(decideAttribute([false, false, false, true], hotel)).toEqual({ action: 'report', value: false, agreeing: 3, total: 4 })
    expect(decideAttribute([true, true, true], hotel)).toEqual({ action: 'none' })
    expect(decideAttribute([false, true], editor)).toEqual({ action: 'none' })
  })
})

describe('reward', () => {
  it('grants a year for every 3 published reviews', () => {
    expect(rewardProgress(4)).toEqual({ done: 1, needed: 3, earned: 1 })
    expect(grantsDue(2, 0)).toBe(0)
    expect(grantsDue(3, 0)).toBe(1)
    expect(grantsDue(6, 1)).toBe(1)
    expect(grantsDue(4, 2)).toBe(0)
  })
  it('extends an active grant instead of overlapping it', () => {
    const now = new Date('2026-09-28T00:00:00Z')
    expect(nextGrantPeriod(now, null).until.toISOString()).toBe('2027-09-28T00:00:00.000Z')
    const active = new Date('2027-01-01T00:00:00Z')
    expect(nextGrantPeriod(now, active).from).toEqual(active)
    expect(nextGrantPeriod(now, new Date('2026-01-01T00:00:00Z')).from).toEqual(now)
  })
})

describe('review invitations', async () => {
  const { decideInvite, inviteSendAfter } = await import('./invitations')
  it('waits 14 days after the booking click', () => {
    expect(inviteSendAfter(new Date('2026-09-01T10:00:00Z')).toISOString()).toBe('2026-09-15T10:00:00.000Z')
  })
  it('sends only with consent, for published hotels, before a review exists', () => {
    expect(decideInvite({ consent: true, reviewedSinceClick: false, hotelPublished: true })).toBe('send')
    expect(decideInvite({ consent: false, reviewedSinceClick: false, hotelPublished: true })).toBe('skip_no_consent')
    expect(decideInvite({ consent: true, reviewedSinceClick: true, hotelPublished: true })).toBe('skip_reviewed')
    expect(decideInvite({ consent: true, reviewedSinceClick: false, hotelPublished: false })).toBe('skip_hotel_hidden')
  })
})
