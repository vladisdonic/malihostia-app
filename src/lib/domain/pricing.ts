// Family price calculator (brief §7). Pure and deterministic; all money is
// computed in integer cents. The result is always an estimate ("orientačný
// odhad") and says which assumptions it made.
//
// Model per night and room type:
// - The base price pays for the room with its first two standard beds,
//   whoever sleeps on them (adults first, then children at no extra cost).
// - Extra adults pay `extraAdultPrice` on a further standard bed or extra bed.
// - Children are placed on a cot, an extra bed or a further standard bed
//   according to `childRules` matching their age on arrival; the cheapest
//   valid arrangement within the room's capacity wins.
// - A child no rule covers is priced like an extra adult.
// - Local tax is per adult per night; children pay it from the exemption age.

import * as z from 'zod'
import { parseIsoDate, type IsoDate } from './age'

export type Board = 'none' | 'breakfast' | 'half' | 'full' | 'all_inclusive'
export type BedKind = 'existing' | 'extra' | 'cot'

export interface ChildRule {
  ageFrom: number
  ageTo: number
  bed: BedKind
  type: 'free' | 'percent' | 'fixed'
  /** percent: % of the per-adult price (base / 2); fixed: € per night. */
  value: number
}

export interface PricingRule {
  id: string
  seasonFrom: IsoDate
  seasonTo: IsoDate
  roomType: string
  basePrice2AdultsNight: number
  board: Board
  childRules: ChildRule[]
  extraAdultPrice: number | null
  localTaxPerAdultNight: number
  /** Children younger than this do not pay the local tax; null = all pay. */
  localTaxChildExemptUnder: number | null
  minNights: number
  source: 'editor' | 'hotel' | 'parents' | 'ai'
  validCheckedAt: IsoDate | null
  standardBeds: number
  extraBedsMax: number
  cotsMax: number
}

export const stayInputSchema = z
  .object({
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    adults: z.number().int().min(1).max(6),
    /** Ages on the arrival day (see age.ts familyAges). */
    childrenAges: z.array(z.number().int().min(0).max(17)).max(8),
    board: z.enum(['none', 'breakfast', 'half', 'full', 'all_inclusive']),
  })
  .refine((v) => v.checkOut > v.checkIn, { message: 'checkOut must be after checkIn', path: ['checkOut'] })
  .refine((v) => nightsBetween(v.checkIn, v.checkOut).length <= 60, {
    message: 'stays longer than 60 nights are not supported',
    path: ['checkOut'],
  })

export type StayInput = z.infer<typeof stayInputSchema>

export type PriceLine =
  | { kind: 'room'; roomType: string; nights: number; unitPrice: number; amount: number }
  | { kind: 'extra_adult'; bed: 'standard' | 'extra'; nights: number; unitPrice: number; amount: number }
  | {
      kind: 'child'
      childIndex: number
      age: number
      bed: BedKind | 'included'
      pricedAsAdult: boolean
      nights: number
      unitPrice: number
      amount: number
    }
  | { kind: 'tax'; persons: number; nights: number; unitPrice: number; amount: number }

export type Assumption =
  | { code: 'estimate' }
  | { code: 'age_on_arrival' }
  | { code: 'nights_outside_seasons'; nights: IsoDate[] }
  | { code: 'child_priced_as_adult'; childIndex: number; age: number }
  | { code: 'stale_price'; checkedAt: IsoDate | null }
  | { code: 'unverified_source'; source: 'parents' | 'ai' }

export type Confidence = 'high' | 'medium' | 'low'

export type StayEstimate =
  | {
      status: 'ok'
      total: number
      currency: 'EUR'
      roomType: string
      lines: PriceLine[]
      assumptions: Assumption[]
      confidence: Confidence
      /** Oldest verification date among the rules used, null if unknown. */
      checkedAt: IsoDate | null
    }
  | { status: 'unavailable'; reason: 'no_rules' }
  | { status: 'unavailable'; reason: 'min_nights'; minNights: number }
  | { status: 'unavailable'; reason: 'capacity' }

/** Prices checked longer ago than this lower the confidence. */
export const STALE_AFTER_DAYS = 180

// ---- dates -------------------------------------------------------------------

function toDayNumber(date: IsoDate): number {
  const { year, month, day } = parseIsoDate(date)
  return Date.UTC(year, month - 1, day) / 86_400_000
}

function fromDayNumber(n: number): IsoDate {
  return new Date(n * 86_400_000).toISOString().slice(0, 10)
}

export function nightsBetween(checkIn: IsoDate, checkOut: IsoDate): IsoDate[] {
  const start = toDayNumber(checkIn)
  const end = toDayNumber(checkOut)
  const nights: IsoDate[] = []
  for (let d = start; d < end; d++) nights.push(fromDayNumber(d))
  return nights
}

// ---- money -------------------------------------------------------------------

const cents = (eur: number) => Math.round(eur * 100)
const euros = (c: number) => c / 100

// ---- occupancy ------------------------------------------------------------------

interface ChildPlacement {
  bed: BedKind | 'included'
  pricedAsAdult: boolean
  nightCents: number
}

interface Occupancy {
  extraAdults: { bed: 'standard' | 'extra'; nightCents: number }[]
  children: ChildPlacement[]
  nightCents: number
}

/** Cheapest valid arrangement for one rule, or null if the family does not fit. */
function arrange(rule: PricingRule, adults: number, ages: readonly number[]): Occupancy | null {
  const perAdult = cents(rule.basePrice2AdultsNight) / 2
  const included = Math.min(rule.standardBeds, 2)
  const extraAdultCount = Math.max(0, adults - 2)
  const adultPrice = rule.extraAdultPrice === null ? null : cents(rule.extraAdultPrice)
  if (extraAdultCount > 0 && adultPrice === null) return null

  // Adults take the included beds, then further standard beds, then extra beds.
  const freeIncluded = Math.max(0, included - adults)
  let freeStandard = rule.standardBeds - included
  let freeExtra = rule.extraBedsMax
  const extraAdults: Occupancy['extraAdults'] = []
  for (let i = 0; i < extraAdultCount; i++) {
    const price = adultPrice as number
    if (freeStandard > 0) {
      freeStandard--
      extraAdults.push({ bed: 'standard', nightCents: price })
    } else if (freeExtra > 0) {
      freeExtra--
      extraAdults.push({ bed: 'extra', nightCents: price })
    } else {
      return null
    }
  }

  const childPrice = (r: ChildRule) =>
    r.type === 'free' ? 0 : r.type === 'fixed' ? cents(r.value) : Math.round((perAdult * r.value) / 100)

  let best: { cost: number; placements: ChildPlacement[] } | null = null
  const current: ChildPlacement[] = []
  const free = { included: freeIncluded, standard: freeStandard, extra: freeExtra, cot: rule.cotsMax }

  const options = (age: number): ChildPlacement[] => {
    const out: ChildPlacement[] = []
    if (free.included > 0) out.push({ bed: 'included', pricedAsAdult: false, nightCents: 0 })
    const matching = rule.childRules.filter((r) => age >= r.ageFrom && age <= r.ageTo)
    for (const r of matching) {
      if (r.bed === 'cot' && free.cot > 0) out.push({ bed: 'cot', pricedAsAdult: false, nightCents: childPrice(r) })
      if (r.bed === 'extra' && free.extra > 0) out.push({ bed: 'extra', pricedAsAdult: false, nightCents: childPrice(r) })
      if (r.bed === 'existing' && free.standard > 0) {
        out.push({ bed: 'existing', pricedAsAdult: false, nightCents: childPrice(r) })
      }
    }
    // Without a rule for this age the child pays like an extra adult.
    if (!matching.length && adultPrice !== null) {
      if (free.standard > 0) out.push({ bed: 'existing', pricedAsAdult: true, nightCents: adultPrice })
      if (free.extra > 0) out.push({ bed: 'extra', pricedAsAdult: true, nightCents: adultPrice })
    }
    return out
  }

  const slot = (bed: ChildPlacement['bed']): keyof typeof free =>
    bed === 'included' ? 'included' : bed === 'existing' ? 'standard' : bed

  const search = (i: number, cost: number) => {
    if (best && cost >= best.cost) return
    if (i === ages.length) {
      best = { cost, placements: [...current] }
      return
    }
    for (const option of options(ages[i])) {
      const key = slot(option.bed)
      free[key]--
      current.push(option)
      search(i + 1, cost + option.nightCents)
      current.pop()
      free[key]++
    }
  }
  search(0, 0)

  const found = best as { cost: number; placements: ChildPlacement[] } | null
  if (!found) return null
  const adultsCost = extraAdults.reduce((s, a) => s + a.nightCents, 0)
  return {
    extraAdults,
    children: found.placements,
    nightCents: cents(rule.basePrice2AdultsNight) + adultsCost + found.cost,
  }
}

function taxCents(rule: PricingRule, adults: number, ages: readonly number[]): { persons: number; unit: number } {
  const exempt = rule.localTaxChildExemptUnder
  const payingChildren = ages.filter((a) => exempt === null || a >= exempt).length
  return { persons: adults + payingChildren, unit: cents(rule.localTaxPerAdultNight) }
}

// ---- estimate ---------------------------------------------------------------------

interface NightPlan {
  night: IsoDate
  rule: PricingRule
  estimated: boolean
  occupancy: Occupancy
}

function nearestRule(rules: readonly PricingRule[], night: IsoDate): PricingRule {
  const n = toDayNumber(night)
  const distance = (r: PricingRule) => {
    const from = toDayNumber(r.seasonFrom)
    const to = toDayNumber(r.seasonTo)
    return n < from ? from - n : n - to
  }
  return [...rules].sort((a, b) => distance(a) - distance(b) || a.id.localeCompare(b.id))[0]
}

type Plan =
  | { ok: true; nights: NightPlan[]; total: number }
  | { ok: false; reason: 'capacity' } | { ok: false; reason: 'min_nights'; minNights: number }

function planRoomType(rules: readonly PricingRule[], input: StayInput, nights: IsoDate[]): Plan {
  const plans: NightPlan[] = []
  for (const night of nights) {
    const covering = rules.filter((r) => r.seasonFrom <= night && night <= r.seasonTo)
    const candidates = covering.length ? covering : [nearestRule(rules, night)]
    let chosen: NightPlan | null = null
    for (const rule of candidates) {
      const occupancy = arrange(rule, input.adults, input.childrenAges)
      if (occupancy && (!chosen || occupancy.nightCents < chosen.occupancy.nightCents)) {
        chosen = { night, rule, estimated: covering.length === 0, occupancy }
      }
    }
    if (!chosen) return { ok: false, reason: 'capacity' }
    plans.push(chosen)
  }
  const minNights = Math.max(...plans.map((p) => p.rule.minNights))
  if (nights.length < minNights) return { ok: false, reason: 'min_nights', minNights }
  const total = plans.reduce((s, p) => {
    const tax = taxCents(p.rule, input.adults, input.childrenAges)
    return s + p.occupancy.nightCents + tax.persons * tax.unit
  }, 0)
  return { ok: true, nights: plans, total }
}

/** Groups consecutive equal amounts into "n × unit" lines. */
function group<T>(items: T[], keyOf: (t: T) => string): { item: T; count: number }[] {
  const out: { item: T; count: number; key: string }[] = []
  for (const item of items) {
    const key = keyOf(item)
    const existing = out.find((o) => o.key === key)
    if (existing) existing.count++
    else out.push({ item, count: 1, key })
  }
  return out
}

function daysBetween(a: IsoDate, b: IsoDate): number {
  return toDayNumber(b) - toDayNumber(a)
}

export function estimateStayPrice(
  rules: readonly PricingRule[],
  rawInput: StayInput,
  /** Today's date, injected to keep the function pure. */
  today: IsoDate,
): StayEstimate {
  const input = stayInputSchema.parse(rawInput)
  const nights = nightsBetween(input.checkIn, input.checkOut)
  const forBoard = rules.filter((r) => r.board === input.board)
  if (!forBoard.length) return { status: 'unavailable', reason: 'no_rules' }

  const roomTypes = [...new Set(forBoard.map((r) => r.roomType))].sort()
  let best: (Plan & { ok: true }) | null = null
  let bestEstimated = Infinity
  const minNightFailures: number[] = []

  for (const roomType of roomTypes) {
    const plan = planRoomType(
      forBoard.filter((r) => r.roomType === roomType),
      input,
      nights,
    )
    if (!plan.ok) {
      if (plan.reason === 'min_nights') minNightFailures.push(plan.minNights)
      continue
    }
    const estimated = plan.nights.filter((n) => n.estimated).length
    if (!best || estimated < bestEstimated || (estimated === bestEstimated && plan.total < best.total)) {
      best = plan
      bestEstimated = estimated
    }
  }

  if (!best) {
    // A longer stay can fix min_nights, so report it before capacity.
    return minNightFailures.length
      ? { status: 'unavailable', reason: 'min_nights', minNights: Math.min(...minNightFailures) }
      : { status: 'unavailable', reason: 'capacity' }
  }
  return buildEstimate(best.nights, input, today)
}

function buildEstimate(plans: NightPlan[], input: StayInput, today: IsoDate): StayEstimate {
  const lines: PriceLine[] = []
  const roomType = plans[0].rule.roomType

  for (const { item, count } of group(plans, (p) => String(cents(p.rule.basePrice2AdultsNight)))) {
    const unit = cents(item.rule.basePrice2AdultsNight)
    lines.push({ kind: 'room', roomType, nights: count, unitPrice: euros(unit), amount: euros(unit * count) })
  }

  const extraAdultSlots = plans.flatMap((p) => p.occupancy.extraAdults.map((a, i) => ({ ...a, i })))
  for (const { item, count } of group(extraAdultSlots, (a) => `${a.i}:${a.bed}:${a.nightCents}`)) {
    lines.push({
      kind: 'extra_adult',
      bed: item.bed,
      nights: count,
      unitPrice: euros(item.nightCents),
      amount: euros(item.nightCents * count),
    })
  }

  input.childrenAges.forEach((age, childIndex) => {
    const perNight = plans.map((p) => p.occupancy.children[childIndex])
    for (const { item, count } of group(perNight, (c) => `${c.bed}:${c.pricedAsAdult}:${c.nightCents}`)) {
      lines.push({
        kind: 'child',
        childIndex,
        age,
        bed: item.bed,
        pricedAsAdult: item.pricedAsAdult,
        nights: count,
        unitPrice: euros(item.nightCents),
        amount: euros(item.nightCents * count),
      })
    }
  })

  const taxes = plans.map((p) => taxCents(p.rule, input.adults, input.childrenAges))
  for (const { item, count } of group(taxes, (t) => `${t.persons}:${t.unit}`)) {
    if (item.unit === 0) continue
    lines.push({
      kind: 'tax',
      persons: item.persons,
      nights: count,
      unitPrice: euros(item.unit),
      amount: euros(item.unit * item.persons * count),
    })
  }

  const totalCents = lines.reduce((s, l) => s + cents(l.amount), 0)

  const assumptions: Assumption[] = [{ code: 'estimate' }]
  if (input.childrenAges.length) assumptions.push({ code: 'age_on_arrival' })
  const outside = plans.filter((p) => p.estimated).map((p) => p.night)
  if (outside.length) assumptions.push({ code: 'nights_outside_seasons', nights: outside })
  input.childrenAges.forEach((age, childIndex) => {
    if (plans.some((p) => p.occupancy.children[childIndex].pricedAsAdult)) {
      assumptions.push({ code: 'child_priced_as_adult', childIndex, age })
    }
  })

  const usedRules = [...new Map(plans.map((p) => [p.rule.id, p.rule])).values()]
  const checkedDates = usedRules.map((r) => r.validCheckedAt)
  const checkedAt = checkedDates.includes(null)
    ? null
    : (checkedDates as IsoDate[]).reduce((a, b) => (a < b ? a : b))
  const stale = checkedAt === null || daysBetween(checkedAt, today) > STALE_AFTER_DAYS
  if (stale) assumptions.push({ code: 'stale_price', checkedAt })
  const weakSource = usedRules.find((r) => r.source === 'parents' || r.source === 'ai')
  if (weakSource) assumptions.push({ code: 'unverified_source', source: weakSource.source as 'parents' | 'ai' })

  const confidence: Confidence = outside.length ? 'low' : stale || weakSource ? 'medium' : 'high'

  return {
    status: 'ok',
    total: euros(totalCents),
    currency: 'EUR',
    roomType,
    lines,
    assumptions,
    confidence,
    checkedAt,
  }
}
