import { describe, expect, it } from 'vitest'
import { familyAges } from './age'
import { estimateStayPrice, nightsBetween, stayInputSchema, type PricingRule, type StayInput } from './pricing'

const TODAY = '2026-09-27'

// The prototype hotel (Hotel Zajačí skok): 129 € / night for two adults with
// breakfast, cot free under 3, extra bed 25 € (3–11) and 35 € (12–17).
function rule(overrides: Partial<PricingRule> = {}): PricingRule {
  return {
    id: 'summer-breakfast',
    seasonFrom: '2027-06-01',
    seasonTo: '2027-09-30',
    roomType: 'Rodinná izba',
    basePrice2AdultsNight: 129,
    board: 'breakfast',
    childRules: [
      { ageFrom: 0, ageTo: 2, bed: 'cot', type: 'free', value: 0 },
      { ageFrom: 3, ageTo: 11, bed: 'extra', type: 'fixed', value: 25 },
      { ageFrom: 12, ageTo: 17, bed: 'extra', type: 'fixed', value: 35 },
    ],
    extraAdultPrice: 35,
    localTaxPerAdultNight: 1.5,
    localTaxChildExemptUnder: 18,
    minNights: 1,
    source: 'hotel',
    validCheckedAt: '2026-09-03',
    standardBeds: 2,
    extraBedsMax: 2,
    cotsMax: 1,
    ...overrides,
  }
}

const JULY: StayInput = {
  checkIn: '2027-07-12',
  checkOut: '2027-07-15',
  adults: 2,
  childrenAges: [1, 4],
  board: 'breakfast',
}

function ok(result: ReturnType<typeof estimateStayPrice>) {
  if (result.status !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(result)}`)
  return result
}

describe('estimateStayPrice — prototype family', () => {
  it('reproduces the prototype calculator: 471 € for 3 nights, kids 1 and 4', () => {
    const r = ok(estimateStayPrice([rule()], JULY, TODAY))
    expect(r.total).toBe(471)
    expect(r.currency).toBe('EUR')
    expect(r.lines).toEqual([
      { kind: 'room', roomType: 'Rodinná izba', nights: 3, unitPrice: 129, amount: 387 },
      { kind: 'child', childIndex: 0, age: 1, bed: 'cot', pricedAsAdult: false, nights: 3, unitPrice: 0, amount: 0 },
      { kind: 'child', childIndex: 1, age: 4, bed: 'extra', pricedAsAdult: false, nights: 3, unitPrice: 25, amount: 75 },
      { kind: 'tax', persons: 2, nights: 3, unitPrice: 1.5, amount: 9 },
    ])
    expect(r.confidence).toBe('high')
    expect(r.checkedAt).toBe('2026-09-03')
    expect(r.assumptions).toEqual([{ code: 'estimate' }, { code: 'age_on_arrival' }])
  })

  it('prices half board through its own rule (prototype: 606 €)', () => {
    const half = rule({
      id: 'summer-half',
      board: 'half',
      basePrice2AdultsNight: 165,
      childRules: [
        { ageFrom: 0, ageTo: 2, bed: 'cot', type: 'free', value: 0 },
        { ageFrom: 3, ageTo: 11, bed: 'extra', type: 'fixed', value: 34 },
      ],
    })
    const r = ok(estimateStayPrice([rule(), half], { ...JULY, board: 'half' }, TODAY))
    expect(r.total).toBe(3 * 165 + 3 * 34 + 9)
  })

  it('adds an extra adult', () => {
    const r = ok(estimateStayPrice([rule()], { ...JULY, adults: 3, childrenAges: [] }, TODAY))
    expect(r.lines).toContainEqual({ kind: 'extra_adult', bed: 'extra', nights: 3, unitPrice: 35, amount: 105 })
    expect(r.total).toBe(387 + 105 + 3 * 3 * 1.5)
    expect(r.assumptions).toEqual([{ code: 'estimate' }])
  })
})

describe('estimateStayPrice — edge cases from the brief', () => {
  it('uses the age on arrival when a child has a birthday during the stay', () => {
    // Born July 2024: 2 years old on 12. 7. 2027? No — the birthday is assumed
    // on 1. 7., so pick a stay starting in June that ends in July.
    const kids = [{ birthYear: 2024, birthMonth: 7 }]
    const input: StayInput = {
      ...JULY,
      checkIn: '2027-06-29',
      checkOut: '2027-07-03',
      childrenAges: familyAges(kids, '2027-06-29'),
    }
    expect(input.childrenAges).toEqual([2])
    const r = ok(estimateStayPrice([rule()], input, TODAY))
    // Still a free cot for the whole stay although the child turns 3 on 1. 7.
    expect(r.lines.find((l) => l.kind === 'child')).toMatchObject({ bed: 'cot', amount: 0, nights: 4 })
    expect(r.assumptions).toContainEqual({ code: 'age_on_arrival' })
  })

  it('splits a stay across a season boundary', () => {
    const off = rule({ id: 'off', seasonFrom: '2026-10-01', seasonTo: '2027-05-31', basePrice2AdultsNight: 116 })
    const r = ok(
      estimateStayPrice([off, rule()], { ...JULY, checkIn: '2027-05-30', checkOut: '2027-06-02', childrenAges: [] }, TODAY),
    )
    expect(r.lines.filter((l) => l.kind === 'room')).toEqual([
      { kind: 'room', roomType: 'Rodinná izba', nights: 2, unitPrice: 116, amount: 232 },
      { kind: 'room', roomType: 'Rodinná izba', nights: 1, unitPrice: 129, amount: 129 },
    ])
    expect(r.total).toBe(232 + 129 + 2 * 3 * 1.5)
    expect(r.confidence).toBe('high')
  })

  it('3 children and 1 extra bed: finds the cheapest valid arrangement', () => {
    const familyRoom = rule({
      standardBeds: 4,
      extraBedsMax: 1,
      childRules: [
        { ageFrom: 0, ageTo: 2, bed: 'cot', type: 'free', value: 0 },
        { ageFrom: 3, ageTo: 11, bed: 'extra', type: 'fixed', value: 25 },
        { ageFrom: 3, ageTo: 17, bed: 'existing', type: 'percent', value: 50 },
      ],
    })
    const r = ok(estimateStayPrice([familyRoom], { ...JULY, childrenAges: [4, 7, 13] }, TODAY))
    const children = r.lines.filter((l) => l.kind === 'child')
    // 50 % of the per-adult price = 32.25 €; one extra bed at 25 € goes to a
    // child aged 3–11, the other two use the room's further standard beds.
    expect(children.map((c) => (c.kind === 'child' ? [c.age, c.bed, c.unitPrice] : null))).toEqual([
      [4, 'extra', 25],
      [7, 'existing', 32.25],
      [13, 'existing', 32.25],
    ])
    expect(r.total).toBe(387 + 3 * (25 + 32.25 + 32.25) + 9)
  })

  it('reports capacity when three children do not fit one extra bed and one cot', () => {
    const tight = rule({ extraBedsMax: 1, cotsMax: 1 })
    expect(estimateStayPrice([tight], { ...JULY, childrenAges: [1, 4, 7] }, TODAY)).toEqual({
      status: 'unavailable',
      reason: 'capacity',
    })
  })

  it('lets a child use the included second bed when only one adult travels', () => {
    const r = ok(estimateStayPrice([rule()], { ...JULY, adults: 1, childrenAges: [8] }, TODAY))
    expect(r.lines.find((l) => l.kind === 'child')).toMatchObject({ bed: 'included', amount: 0 })
    expect(r.total).toBe(387 + 3 * 1.5)
  })
})

describe('estimateStayPrice — rules and confidence', () => {
  it('prices a child no rule covers like an extra adult', () => {
    const noTeenRule = rule({ childRules: [{ ageFrom: 0, ageTo: 11, bed: 'extra', type: 'fixed', value: 25 }] })
    const r = ok(estimateStayPrice([noTeenRule], { ...JULY, childrenAges: [15] }, TODAY))
    expect(r.lines.find((l) => l.kind === 'child')).toMatchObject({ pricedAsAdult: true, unitPrice: 35 })
    expect(r.assumptions).toContainEqual({ code: 'child_priced_as_adult', childIndex: 0, age: 15 })
  })

  it('charges local tax to children from the exemption age', () => {
    const r = ok(estimateStayPrice([rule({ localTaxChildExemptUnder: 15 })], { ...JULY, childrenAges: [4, 16] }, TODAY))
    expect(r.lines.find((l) => l.kind === 'tax')).toMatchObject({ persons: 3, amount: 13.5 })
    const all = ok(estimateStayPrice([rule({ localTaxChildExemptUnder: null })], { ...JULY, childrenAges: [4] }, TODAY))
    expect(all.lines.find((l) => l.kind === 'tax')).toMatchObject({ persons: 3 })
  })

  it('omits the tax line when there is no local tax', () => {
    const r = ok(estimateStayPrice([rule({ localTaxPerAdultNight: 0 })], JULY, TODAY))
    expect(r.lines.some((l) => l.kind === 'tax')).toBe(false)
  })

  it('estimates nights outside every season from the nearest one, with low confidence', () => {
    const r = ok(estimateStayPrice([rule()], { ...JULY, checkIn: '2027-10-01', checkOut: '2027-10-03', childrenAges: [] }, TODAY))
    expect(r.total).toBe(2 * 129 + 2 * 2 * 1.5)
    expect(r.confidence).toBe('low')
    expect(r.assumptions).toContainEqual({ code: 'nights_outside_seasons', nights: ['2027-10-01', '2027-10-02'] })
  })

  it('picks the nearest season for an uncovered night', () => {
    const winter = rule({ id: 'winter', seasonFrom: '2027-12-01', seasonTo: '2028-02-28', basePrice2AdultsNight: 150 })
    const r = ok(
      estimateStayPrice([rule(), winter], { ...JULY, checkIn: '2027-11-28', checkOut: '2027-11-29', childrenAges: [] }, TODAY),
    )
    expect(r.lines[0]).toMatchObject({ unitPrice: 150 })
  })

  it('lowers confidence for stale prices and unverified sources', () => {
    const stale = ok(estimateStayPrice([rule({ validCheckedAt: '2025-01-01' })], JULY, TODAY))
    expect(stale.confidence).toBe('medium')
    expect(stale.assumptions).toContainEqual({ code: 'stale_price', checkedAt: '2025-01-01' })

    const unknownDate = ok(estimateStayPrice([rule({ validCheckedAt: null })], JULY, TODAY))
    expect(unknownDate.checkedAt).toBeNull()
    expect(unknownDate.confidence).toBe('medium')

    const fromAi = ok(estimateStayPrice([rule({ source: 'ai' })], JULY, TODAY))
    expect(fromAi.confidence).toBe('medium')
    expect(fromAi.assumptions).toContainEqual({ code: 'unverified_source', source: 'ai' })
  })

  it('reports the oldest verification date of the rules used', () => {
    const off = rule({ id: 'off', seasonFrom: '2026-10-01', seasonTo: '2027-05-31', validCheckedAt: '2026-08-01' })
    const r = ok(estimateStayPrice([off, rule()], { ...JULY, checkIn: '2027-05-31', checkOut: '2027-06-02' }, TODAY))
    expect(r.checkedAt).toBe('2026-08-01')
  })

  it('chooses the cheapest room type that fits the family', () => {
    const double = rule({ id: 'double', roomType: 'Dvojlôžková izba', basePrice2AdultsNight: 99, extraBedsMax: 0 })
    const family = rule({ id: 'family', roomType: 'Rodinná izba' })
    // Kids 1 and 4 do not fit the double (no extra bed), so the family room wins.
    expect(ok(estimateStayPrice([double, family], JULY, TODAY)).roomType).toBe('Rodinná izba')
    // Without kids the double is cheaper.
    expect(ok(estimateStayPrice([double, family], { ...JULY, childrenAges: [] }, TODAY)).roomType).toBe('Dvojlôžková izba')
  })

  it('prefers a room type whose seasons cover the stay over a cheaper estimate', () => {
    const covered = rule({ id: 'covered', roomType: 'B izba', basePrice2AdultsNight: 140 })
    const elsewhere = rule({ id: 'elsewhere', roomType: 'A izba', basePrice2AdultsNight: 90, seasonFrom: '2027-01-01', seasonTo: '2027-01-31' })
    expect(ok(estimateStayPrice([elsewhere, covered], JULY, TODAY)).roomType).toBe('B izba')
  })

  it('places a child on an existing bed or a cot when those are the only options', () => {
    const r = ok(
      estimateStayPrice(
        [
          rule({
            standardBeds: 3,
            extraBedsMax: 0,
            childRules: [
              { ageFrom: 0, ageTo: 2, bed: 'cot', type: 'fixed', value: 5 },
              { ageFrom: 3, ageTo: 17, bed: 'existing', type: 'fixed', value: 20 },
            ],
          }),
        ],
        { ...JULY, childrenAges: [1, 9] },
        TODAY,
      ),
    )
    expect(r.lines.filter((l) => l.kind === 'child').map((l) => (l.kind === 'child' ? l.bed : null))).toEqual([
      'cot',
      'existing',
    ])
  })

  it('puts a third adult on a free standard bed before an extra bed', () => {
    const r = ok(estimateStayPrice([rule({ standardBeds: 3 })], { ...JULY, adults: 3, childrenAges: [] }, TODAY))
    expect(r.lines.find((l) => l.kind === 'extra_adult')).toMatchObject({ bed: 'standard' })
  })
})

describe('estimateStayPrice — branch details', () => {
  it('puts an uncovered child on a free standard bed at the adult price', () => {
    const r = ok(
      estimateStayPrice(
        [rule({ standardBeds: 3, extraBedsMax: 0, childRules: [] })],
        { ...JULY, childrenAges: [9] },
        TODAY,
      ),
    )
    expect(r.lines.find((l) => l.kind === 'child')).toMatchObject({ bed: 'existing', pricedAsAdult: true, unitPrice: 35 })
  })

  it('cannot place an uncovered child when the hotel has no adult price', () => {
    expect(
      estimateStayPrice([rule({ extraAdultPrice: null, childRules: [] })], { ...JULY, childrenAges: [9] }, TODAY),
    ).toMatchObject({ reason: 'capacity' })
  })

  it('cannot place an uncovered child without any free bed', () => {
    expect(
      estimateStayPrice([rule({ extraBedsMax: 0, childRules: [] })], { ...JULY, childrenAges: [9] }, TODAY),
    ).toMatchObject({ reason: 'capacity' })
  })

  it('breaks ties between equally distant seasons by rule id', () => {
    const june = rule({ id: 'b-june', seasonFrom: '2027-06-01', seasonTo: '2027-06-10', basePrice2AdultsNight: 100 })
    const july = rule({ id: 'a-july', seasonFrom: '2027-06-20', seasonTo: '2027-06-30', basePrice2AdultsNight: 120 })
    const r = ok(
      estimateStayPrice([june, july], { ...JULY, checkIn: '2027-06-15', checkOut: '2027-06-16', childrenAges: [] }, TODAY),
    )
    expect(r.lines[0]).toMatchObject({ unitPrice: 120 })
  })

  it('picks the cheaper of two overlapping rules for the same night', () => {
    const regular = rule({ id: 'regular' })
    const promo = rule({ id: 'promo', basePrice2AdultsNight: 119 })
    const expensive = rule({ id: 'expensive', basePrice2AdultsNight: 139 })
    expect(ok(estimateStayPrice([regular, promo, expensive], JULY, TODAY)).lines[0]).toMatchObject({ unitPrice: 119 })
  })
})

describe('estimateStayPrice — unavailable', () => {
  it('needs rules for the chosen board', () => {
    expect(estimateStayPrice([rule()], { ...JULY, board: 'all_inclusive' }, TODAY)).toEqual({
      status: 'unavailable',
      reason: 'no_rules',
    })
  })

  it('enforces minimum nights (the smallest across room types)', () => {
    const a = rule({ id: 'a', roomType: 'A', minNights: 5 })
    const b = rule({ id: 'b', roomType: 'B', minNights: 4 })
    expect(estimateStayPrice([a, b], JULY, TODAY)).toEqual({ status: 'unavailable', reason: 'min_nights', minNights: 4 })
  })

  it('reports min nights before capacity', () => {
    const tooSmall = rule({ id: 'small', roomType: 'Small', extraBedsMax: 0, cotsMax: 0 })
    const minStay = rule({ id: 'long', roomType: 'Long', minNights: 7 })
    expect(estimateStayPrice([tooSmall, minStay], JULY, TODAY)).toMatchObject({ reason: 'min_nights', minNights: 7 })
  })

  it('cannot host extra adults when the hotel has no price for them', () => {
    expect(
      estimateStayPrice([rule({ extraAdultPrice: null })], { ...JULY, adults: 3, childrenAges: [] }, TODAY),
    ).toMatchObject({ reason: 'capacity' })
  })

  it('cannot host more adults than beds', () => {
    expect(
      estimateStayPrice([rule({ extraBedsMax: 0 })], { ...JULY, adults: 3, childrenAges: [] }, TODAY),
    ).toMatchObject({ reason: 'capacity' })
  })
})

describe('input validation', () => {
  it('rejects a check-out before check-in, bad ages and very long stays', () => {
    expect(() => estimateStayPrice([rule()], { ...JULY, checkOut: '2027-07-12' }, TODAY)).toThrow()
    expect(() => estimateStayPrice([rule()], { ...JULY, childrenAges: [18] }, TODAY)).toThrow()
    expect(() => estimateStayPrice([rule()], { ...JULY, checkOut: '2027-10-01' }, TODAY)).toThrow()
    expect(stayInputSchema.safeParse({ ...JULY, adults: 0 }).success).toBe(false)
  })

  it('lists nights between two dates', () => {
    expect(nightsBetween('2027-12-30', '2028-01-02')).toEqual(['2027-12-30', '2027-12-31', '2028-01-01'])
  })
})
