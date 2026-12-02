import { familyBands } from '@/lib/domain/age'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import type { CollectionFilter, HotelSummary } from '@/lib/catalog/queries'
import { FILTERS, type FilterDefinition, type Sort } from './params'

export function matchesFilter(h: HotelSummary, f: FilterDefinition): boolean {
  const t = f.test
  switch (t.kind) {
    case 'pets':
      return h.petsAllowed === true
    case 'vouchers':
      return h.vouchers === true
    case 'price':
      return h.priceFrom !== null && h.priceFrom <= t.max
    case 'attribute': {
      const v = h.freeValues[t.key] ?? h.premiumValues?.[t.key]
      if (v === undefined) return false
      if (t.max !== undefined) return typeof v === 'number' && v <= t.max
      if ('equals' in t && t.equals !== undefined) return v === t.equals
      if ('notEquals' in t && t.notEquals !== undefined) return v !== t.notEquals
      return true
    }
  }
}

/** Bands to rank by: the family's, else all four. */
export function activeBands(ages: readonly number[]): AgeBand[] {
  const bands = familyBands(ages)
  return bands.length ? bands : [...AGE_BANDS]
}

/** Mean score over the given bands; null when any band has too little data. */
export function familyScore(h: HotelSummary, bands: readonly AgeBand[]): number | null {
  const values = bands.map((b) => h.scores[b].score)
  if (values.some((v) => v === null)) return null
  return values.reduce<number>((a, b) => a + (b as number), 0) / values.length
}

export function applySearch(
  hotels: readonly HotelSummary[],
  opts: { region?: string; filters: string[]; sort: Sort; ages: readonly number[]; allowPremiumFilters: boolean },
): HotelSummary[] {
  const defs = FILTERS.filter((f) => opts.filters.includes(f.id) && (!f.premium || opts.allowPremiumFilters))
  const bands = activeBands(opts.ages)
  const list = hotels.filter((h) => (!opts.region || h.region.slug === opts.region) && defs.every((f) => matchesFilter(h, f)))

  const byName = (a: HotelSummary, b: HotelSummary) => a.name.localeCompare(b.name, 'sk')
  const sorters: Record<Sort, (a: HotelSummary, b: HotelSummary) => number> = {
    // "Málo údajov" always goes last.
    index: (a, b) => (familyScore(b, bands) ?? -1) - (familyScore(a, bands) ?? -1) || byName(a, b),
    cena: (a, b) => (a.priceFrom ?? Infinity) - (b.priceFrom ?? Infinity) || byName(a, b),
    rodicia: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviewCount - a.reviewCount || byName(a, b),
  }
  return [...list].sort(sorters[opts.sort])
}

/** Collections are public pages, so they only ever use free attributes. */
export function matchesCollection(h: HotelSummary, f: CollectionFilter): boolean {
  if (f.pets && h.petsAllowed !== true) return false
  if (f.vouchers && h.vouchers !== true) return false
  if (f.attributes?.some((key) => h.freeValues[key] !== true)) return false
  if (f.max && Object.entries(f.max).some(([key, max]) => typeof h.freeValues[key] !== 'number' || (h.freeValues[key] as number) > max)) {
    return false
  }
  return true
}
