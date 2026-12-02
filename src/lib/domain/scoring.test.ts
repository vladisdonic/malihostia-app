import { describe, expect, it } from 'vitest'
import { ATTRIBUTES } from '../../../scripts/seed/attributes'
import { HOTELS } from '../../../scripts/seed/demo'
import { scoringValues } from '../../../scripts/seed/values'
import { bestValue, computeHotelScores, potentialGain, toScoreRows, type HotelValues } from './scoring'
import { AGE_BANDS, type AgeBand, type AttributeDefinition, type AttributeValue, type BandWeights } from './types'

// ---- a small synthetic catalogue ---------------------------------------------

const w = (b0: number, b1: number, b2: number, b3: number): BandWeights => ({ '0-2': b0, '3-6': b1, '7-12': b2, '13+': b3 })

function attr(partial: Partial<AttributeDefinition> & Pick<AttributeDefinition, 'key' | 'categoryKey'>): AttributeDefinition {
  return {
    label: partial.key,
    valueType: 'bool',
    normalizer: { type: 'bool' },
    weights: w(1, 1, 1, 1),
    isPremium: false,
    isFilterable: false,
    isFreeFilter: false,
    ...partial,
  }
}

const MINI: AttributeDefinition[] = [
  attr({ key: 'crib', categoryKey: 'room', weights: w(4, 1, 0, 0) }),
  attr({ key: 'family_room', categoryKey: 'room', weights: w(2, 2, 2, 2) }),
  attr({ key: 'pool', categoryKey: 'water', weights: w(1, 2, 3, 3) }),
  attr({
    key: 'pool_temp',
    categoryKey: 'water',
    valueType: 'number',
    normalizer: { type: 'piecewise', points: [[26, 0], [32, 1]] },
    weights: w(3, 2, 0, 0),
    appliesWhen: { attribute: 'pool', equals: true },
  }),
  attr({
    key: 'pool_fenced',
    categoryKey: 'water',
    weights: w(4, 2, 0, 0),
    appliesWhen: { attribute: 'pool', equals: true },
    dealbreaker: { bands: ['0-2'], when: false, cap: 60, reason: 'Neoplotený bazén' },
  }),
  attr({
    key: 'animators',
    categoryKey: 'program',
    valueType: 'enum',
    enumOptions: [
      { value: 'none', label: 'Nie' },
      { value: 'daily', label: 'Denne' },
    ],
    normalizer: { type: 'map', map: { none: 0, daily: 1 } },
    weights: w(0, 4, 4, 1),
  }),
  attr({
    key: 'animators_slovak',
    categoryKey: 'program',
    weights: w(0, 3, 2, 0),
    appliesWhen: { attribute: 'animators', notEquals: 'none' },
  }),
  attr({ key: 'teen_club', categoryKey: 'program', weights: w(0, 0, 1, 5) }),
  attr({ key: 'note', categoryKey: 'room', valueType: 'text', normalizer: { type: 'none' }, weights: w(0, 0, 0, 0) }),
]

const EQUAL: Record<AgeBand, Record<'room' | 'food' | 'water' | 'program' | 'safety' | 'surroundings' | 'parents' | 'access', number>> =
  Object.fromEntries(
    AGE_BANDS.map((b) => [
      b,
      { room: 1, food: 1, water: 1, program: 1, safety: 1, surroundings: 1, parents: 1, access: 1 },
    ]),
  ) as never

// ---- fixtures from the brief --------------------------------------------------------

const BABY_PARADISE: HotelValues = {
  crib: true,
  family_room: true,
  pool: true,
  pool_temp: 32,
  pool_fenced: true,
  animators: 'none',
  teen_club: false,
}

const TEEN_RESORT: HotelValues = {
  crib: false,
  family_room: true,
  pool: true,
  pool_temp: 27,
  pool_fenced: true,
  animators: 'daily',
  animators_slovak: false,
  teen_club: true,
}

describe('computeHotelScores on fixtures', () => {
  it('rates a baby paradise high for 0–2 and low for teenagers', () => {
    const s = computeHotelScores(MINI, BABY_PARADISE, { categoryWeights: EQUAL })
    expect(s.bands['0-2'].score).toBe(100)
    expect(s.bands['13+'].score).toBeLessThan(70)
    expect(s.bands['0-2'].score!).toBeGreaterThan(s.bands['13+'].score!)
  })

  it('rates a teen resort high for 13+ and lower for babies', () => {
    const s = computeHotelScores(MINI, TEEN_RESORT, { categoryWeights: EQUAL })
    expect(s.bands['13+'].score!).toBeGreaterThan(80)
    expect(s.bands['0-2'].score!).toBeLessThan(s.bands['13+'].score!)
  })

  it('returns "Málo údajov" (null) below 50 % coverage, never an invented number', () => {
    const s = computeHotelScores(MINI, { family_room: true }, { categoryWeights: EQUAL })
    for (const band of AGE_BANDS) {
      expect(s.bands[band].score).toBeNull()
      expect(s.bands[band].coverage).toBeLessThan(0.5)
    }
    expect(s.bands['0-2'].categories.room.score).toBeNull()
  })

  it('caps the band score by a dealbreaker and explains why', () => {
    const s = computeHotelScores(MINI, { ...BABY_PARADISE, pool_fenced: false }, { categoryWeights: EQUAL })
    expect(s.bands['0-2'].score).toBe(60)
    expect(s.bands['0-2'].cappedBy).toEqual(['Neoplotený bazén'])
    // Other bands are not capped.
    expect(s.bands['3-6'].cappedBy).toEqual([])
  })

  it('reports the dealbreaker even when the score is already below the cap', () => {
    const s = computeHotelScores(
      MINI,
      { crib: false, family_room: false, pool: true, pool_temp: 26, pool_fenced: false },
      { categoryWeights: EQUAL },
    )
    expect(s.bands['0-2'].score).toBeLessThan(60)
    expect(s.bands['0-2'].cappedBy).toEqual(['Neoplotený bazén'])
  })

  it('does not count attributes that do not apply (no pool → fencing irrelevant)', () => {
    const noPool = computeHotelScores(MINI, { crib: true, family_room: true, pool: false }, { categoryWeights: EQUAL })
    expect(noPool.bands['0-2'].categories.water.coverage).toBe(1)
    expect(noPool.bands['0-2'].categories.water.score).toBe(0)
    expect(noPool.bands['0-2'].cappedBy).toEqual([])
  })

  it('treats a dependant of an unknown parent as relevant (it lowers coverage)', () => {
    const s = computeHotelScores(MINI, { crib: true, family_room: true }, { categoryWeights: EQUAL })
    expect(s.bands['0-2'].categories.water.coverage).toBe(0)
  })

  it('supports notEquals conditions', () => {
    const withoutAnimators = computeHotelScores(MINI, { animators: 'none', animators_slovak: true, teen_club: true })
    const withAnimators = computeHotelScores(MINI, { animators: 'daily', animators_slovak: true, teen_club: true })
    expect(withoutAnimators.bands['3-6'].categories.program.score).toBe(0)
    expect(withAnimators.bands['3-6'].categories.program.score).toBe(100)
  })

  it('ignores informational attributes and irrelevant categories', () => {
    const s = computeHotelScores(MINI, BABY_PARADISE, { categoryWeights: EQUAL })
    // Food has no attributes in the mini catalogue.
    expect(s.bands['0-2'].categories.food).toEqual({ score: null, coverage: 0 })
    // Program is irrelevant for babies (all weights 0).
    expect(s.bands['0-2'].categories.program).toEqual({ score: null, coverage: 0 })
  })

  it('rejects values for attributes that do not exist', () => {
    expect(() => computeHotelScores(MINI, { sauna: true })).toThrow(/unknown attribute "sauna"/)
  })

  it('returns null for every band when nothing at all is known', () => {
    const s = computeHotelScores(MINI, {})
    for (const band of AGE_BANDS) expect(s.bands[band]).toMatchObject({ score: null, coverage: 0, cappedBy: [] })
  })

  it('handles an empty catalogue', () => {
    expect(computeHotelScores([], {}).bands['0-2']).toMatchObject({ score: null, coverage: 0 })
  })

  it('uses the methodology version it is given', () => {
    expect(computeHotelScores(MINI, {}, { methodologyVersion: 'test-1' }).methodologyVersion).toBe('test-1')
  })

  it('respects a custom low-data threshold', () => {
    const values = { family_room: true, pool: true }
    expect(computeHotelScores(MINI, values, { categoryWeights: EQUAL }).bands['0-2'].score).toBeNull()
    expect(
      computeHotelScores(MINI, values, { categoryWeights: EQUAL, lowDataThreshold: 0.1 }).bands['0-2'].score,
    ).not.toBeNull()
  })
})

// ---- properties on the real catalogue -----------------------------------------------

/** Deterministic PRNG (mulberry32) so property tests are reproducible. */
function rng(seed: number) {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function randomValue(a: AttributeDefinition, rand: () => number): AttributeValue {
  if (a.valueType === 'bool') return rand() < 0.5
  if (a.valueType === 'enum') return a.enumOptions![Math.floor(rand() * a.enumOptions!.length)].value
  if (a.normalizer.type === 'piecewise') {
    const xs = a.normalizer.points.map((p) => p[0])
    const lo = Math.min(...xs) - 5
    const hi = Math.max(...xs) + 5
    return Math.round(lo + rand() * (hi - lo))
  }
  return 'x'
}

function randomHotel(seed: number, knownShare: number): Record<string, AttributeValue> {
  const rand = rng(seed)
  const values: Record<string, AttributeValue> = {}
  for (const a of ATTRIBUTES) if (rand() < knownShare) values[a.key] = randomValue(a, rand)
  return values
}

const PARENTS = new Set(ATTRIBUTES.flatMap((a) => (a.appliesWhen ? [a.appliesWhen.attribute] : [])))

describe('scoring properties', () => {
  it('is monotone: learning a best-possible value never lowers any band score', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const values = randomHotel(seed, 0.7)
      const before = computeHotelScores(ATTRIBUTES, values)
      for (const a of ATTRIBUTES) {
        if (a.key in values) continue
        const after = computeHotelScores(ATTRIBUTES, { ...values, [a.key]: bestValue(a)! })
        for (const band of AGE_BANDS) {
          const b = before.bands[band]
          const x = after.bands[band]
          expect(x.coverage).toBeGreaterThanOrEqual(b.coverage - 1e-12)
          if (b.score !== null) expect(x.score).not.toBeNull()
          if (b.score !== null) expect(x.score!).toBeGreaterThanOrEqual(b.score)
        }
      }
    }
  })

  it('is monotone: turning a known "no" into "yes" never lowers a score', () => {
    for (let seed = 100; seed <= 140; seed++) {
      const values = randomHotel(seed, 0.9)
      const before = computeHotelScores(ATTRIBUTES, values)
      for (const a of ATTRIBUTES) {
        if (a.valueType !== 'bool' || values[a.key] !== false || PARENTS.has(a.key)) continue
        const after = computeHotelScores(ATTRIBUTES, { ...values, [a.key]: true })
        for (const band of AGE_BANDS) {
          if (before.bands[band].score === null) continue
          expect(after.bands[band].score!).toBeGreaterThanOrEqual(before.bands[band].score!)
        }
      }
    }
  })

  it('does not depend on the order of attributes or values', () => {
    for (let seed = 200; seed <= 220; seed++) {
      const values = randomHotel(seed, 0.8)
      const shuffledAttrs = [...ATTRIBUTES].sort(() => rng(seed)() - 0.5).reverse()
      const shuffledValues = Object.fromEntries(Object.entries(values).reverse())
      expect(computeHotelScores(shuffledAttrs, shuffledValues)).toEqual(computeHotelScores(ATTRIBUTES, values))
    }
  })

  it('keeps every score within 0–100 and coverage within 0–1', () => {
    for (let seed = 300; seed <= 340; seed++) {
      const s = computeHotelScores(ATTRIBUTES, randomHotel(seed, rng(seed)()))
      for (const band of AGE_BANDS) {
        const b = s.bands[band]
        expect(b.coverage).toBeGreaterThanOrEqual(0)
        expect(b.coverage).toBeLessThanOrEqual(1)
        if (b.score !== null) {
          expect(b.score).toBeGreaterThanOrEqual(0)
          expect(b.score).toBeLessThanOrEqual(100)
        }
      }
    }
  })
})

// ---- demo hotels (sanity against the prototype story) -----------------------------

describe('demo hotels', () => {
  const score = (slug: string, band: AgeBand) =>
    computeHotelScores(ATTRIBUTES, scoringValues(HOTELS.find((h) => h.slug === slug)!)).bands[band]

  it('shows "Málo údajov" for the low-data hotel (prototype Hotel Vodník)', () => {
    for (const band of AGE_BANDS) expect(score('hotel-zabi-kral', band).score).toBeNull()
  })

  it('caps the chalet with an unfenced pool for babies', () => {
    expect(score('chata-medvedie-labky', '0-2').cappedBy).toEqual(['Neoplotený bazén'])
    expect(score('chata-medvedie-labky', '0-2').score!).toBeLessThanOrEqual(60)
  })

  it('keeps the prototype ordering for babies vs teenagers at Hotel Zajačí skok', () => {
    expect(score('hotel-zajaci-skok', '0-2').score!).toBeGreaterThan(score('hotel-zajaci-skok', '13+').score!)
  })

  it('ranks the aquapark resort above the baby hotel for school kids', () => {
    expect(score('rodinny-rezort-kamzici-dvor', '7-12').score!).toBeGreaterThan(score('hotel-zajaci-skok', '7-12').score!)
    expect(score('hotel-zajaci-skok', '0-2').score!).toBeGreaterThan(score('rodinny-rezort-kamzici-dvor', '0-2').score!)
  })
})

// ---- helpers --------------------------------------------------------------------------

describe('toScoreRows', () => {
  it('emits one overall and eight category rows per band', () => {
    const rows = toScoreRows('h1', computeHotelScores(MINI, BABY_PARADISE))
    expect(rows).toHaveLength(4 * 9)
    const overall = rows.find((r) => r.age_band === '0-2' && r.category_key === null)!
    expect(overall).toMatchObject({ hotel_id: 'h1', score: expect.any(Number), capped_by: [] })
    expect(rows.every((r) => Number.isInteger(r.coverage * 1000))).toBe(true)
  })
})

describe('potentialGain', () => {
  const values: HotelValues = { crib: true, family_room: false, pool: true, pool_fenced: true, pool_temp: 30 }

  it('estimates how much a missing value could raise the score', () => {
    const gain = potentialGain(MINI, values, 'teen_club', '13+', { categoryWeights: EQUAL, lowDataThreshold: 0 })
    expect(gain).toBeGreaterThan(0)
  })

  it('treats "Málo údajov" as zero on both sides', () => {
    expect(potentialGain(MINI, {}, 'crib', '0-2')).toBe(0)
  })

  it('is zero for known values and informational attributes', () => {
    expect(potentialGain(MINI, values, 'crib', '0-2')).toBe(0)
    expect(potentialGain(MINI, values, 'note', '0-2')).toBe(0)
  })

  it('rejects unknown attributes', () => {
    expect(() => potentialGain(MINI, values, 'sauna', '0-2')).toThrow(/Unknown attribute/)
  })
})

describe('bestValue', () => {
  it('picks the value with the highest normalised score', () => {
    expect(bestValue(MINI[0])).toBe(true)
    expect(bestValue(MINI[3])).toBe(32)
    expect(bestValue(MINI[5])).toBe('daily')
    expect(bestValue(MINI[8])).toBeNull()
  })
})
