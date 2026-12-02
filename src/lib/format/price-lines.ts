import { sk } from '@/copy/sk'
import type { Assumption, PriceLine } from '@/lib/domain/pricing'
import { formatDate, formatEur, nightsText } from './sk'

// Human texts for the calculator result: the domain returns structured lines
// and assumption codes, the wording lives here and in sk.ts.

export function priceLineLabel(line: PriceLine): string {
  const t = sk.detail.priceLine
  const unit = formatEur(line.unitPrice)
  switch (line.kind) {
    case 'room':
      return t.room(line.roomType, nightsText(line.nights), unit)
    case 'extra_adult':
      return t.extraAdult(t.beds[line.bed], line.nights, unit)
    case 'child': {
      const bed = `${t.beds[line.bed]}${line.pricedAsAdult ? t.asAdult : ''}`
      return line.amount === 0 ? t.child(line.age, bed) : t.childPaid(line.age, bed, line.nights, unit)
    }
    case 'tax':
      return t.tax(line.persons, line.nights, unit)
  }
}

export function priceLineAmount(line: PriceLine): string {
  return line.amount === 0 ? sk.detail.priceLine.free : formatEur(line.amount)
}

/** Assumptions worth telling the parent; "estimate" is the hint line itself. */
export function assumptionText(a: Assumption): string | null {
  const t = sk.detail.assumption
  switch (a.code) {
    case 'estimate':
      return null
    case 'age_on_arrival':
      return t.age_on_arrival
    case 'nights_outside_seasons':
      return t.nights_outside_seasons(nightsText(a.nights.length))
    case 'child_priced_as_adult':
      return t.child_priced_as_adult(a.age)
    case 'stale_price':
      return t.stale_price(a.checkedAt ? formatDate(a.checkedAt) : null)
    case 'unverified_source':
      return t.unverified_source[a.source]
  }
}
