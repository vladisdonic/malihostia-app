import { distanceMeters } from './geo'

export type MatchReason = 'domain' | 'name_distance'

export type Matchable = {
  id: string
  name: string
  lat: number
  lng: number
  websiteDomain: string | null
}

export type DedupeCandidate = Matchable & {
  sourceRef: string
  /** Number of filled optional fields; the most complete candidate of a group is kept. */
  completeness: number
  /** The editor confirmed this is not a duplicate; never flag it again. */
  duplicateDismissed: boolean
}

export type DuplicateFlags = {
  duplicateOf: string | null
  matchHotelId: string | null
  matchReason: MatchReason | null
}

export const MATCH_DISTANCE_M = 150
export const NAME_SIMILARITY_MIN = 0.8

/** Portals and social networks many places list instead of their own website. */
export const SHARED_DOMAINS = new Set([
  'booking.com',
  'facebook.com',
  'm.facebook.com',
  'instagram.com',
  'google.com',
  'sites.google.com',
  'airbnb.com',
  'tripadvisor.com',
  'sk-hotel.sk',
  'ubytovanienaslovensku.eu',
  'megaubytovanie.sk',
  'e-chalupy.sk',
  'kamnavylet.sk',
  'slovakia.travel',
])

const GENERIC_WORDS = new Set([
  'hotel',
  'penzion',
  'chata',
  'chalupa',
  'chaty',
  'apartmany',
  'apartman',
  'wellness',
  'resort',
  'rezort',
  'spa',
  'ubytovanie',
  'privat',
  'garni',
])

/** "Penzión „Pod Lipou“ ***" → "pod lipou". */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((word) => word && !GENERIC_WORDS.has(word))
    .join(' ')
}

function bigrams(s: string): Map<string, number> {
  const grams = new Map<string, number>()
  const compact = s.replace(/ /g, '')
  for (let i = 0; i + 1 < compact.length; i++) {
    const g = compact.slice(i, i + 2)
    grams.set(g, (grams.get(g) ?? 0) + 1)
  }
  return grams
}

/** Sørensen–Dice coefficient over character bigrams of normalized names (0–1). */
export function nameSimilarity(a: string, b: string): number {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  if (!na || !nb) return 0
  if (na === nb) return 1
  const ga = bigrams(na)
  const gb = bigrams(nb)
  let total = 0
  for (const n of ga.values()) total += n
  for (const n of gb.values()) total += n
  if (total === 0) return 0
  let overlap = 0
  for (const [g, n] of ga) overlap += Math.min(n, gb.get(g) ?? 0)
  return (2 * overlap) / total
}

/** "sk-sk.facebook.com" counts as facebook.com: portal subdomains are not a place's own website. */
export function isSharedDomain(domain: string): boolean {
  const parts = domain.split('.')
  return parts.some((_, i) => SHARED_DOMAINS.has(parts.slice(i).join('.')))
}

/** Why two places are probably the same, or null. */
export function matchReason(a: Matchable, b: Matchable): MatchReason | null {
  if (a.websiteDomain && a.websiteDomain === b.websiteDomain && !isSharedDomain(a.websiteDomain)) return 'domain'
  // Written so that a missing position (NaN) never counts as "nearby".
  if (!(distanceMeters(a, b) <= MATCH_DISTANCE_M)) return null
  return nameSimilarity(a.name, b.name) >= NAME_SIMILARITY_MIN ? 'name_distance' : null
}

function isBetterPrimary(a: DedupeCandidate, b: DedupeCandidate): boolean {
  if (a.completeness !== b.completeness) return a.completeness > b.completeness
  // OSM areas (ways) usually carry more reliable data than stray nodes.
  const rank = (ref: string) => (ref.startsWith('node/') ? 1 : 0)
  if (rank(a.sourceRef) !== rank(b.sourceRef)) return rank(a.sourceRef) < rank(b.sourceRef)
  return a.sourceRef < b.sourceRef
}

/**
 * Duplicate flags for every candidate: a match with an existing hotel wins;
 * otherwise candidates that match each other form groups (transitively) and
 * all but the most complete one point to it. Dismissed candidates are never
 * flagged and never grouped.
 */
export function computeDuplicates(candidates: DedupeCandidate[], hotels: Matchable[]): Map<string, DuplicateFlags> {
  const flags = new Map<string, DuplicateFlags>()
  const active = candidates.filter((c) => !c.duplicateDismissed)

  const parent = new Map<string, string>(active.map((c) => [c.id, c.id]))
  const find = (id: string): string => {
    let root = id
    while (parent.get(root) !== root) root = parent.get(root) as string
    parent.set(id, root)
    return root
  }
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      if (matchReason(active[i], active[j])) parent.set(find(active[i].id), find(active[j].id))
    }
  }

  const primaries = new Map<string, DedupeCandidate>()
  for (const c of active) {
    const root = find(c.id)
    const current = primaries.get(root)
    if (!current || isBetterPrimary(c, current)) primaries.set(root, c)
  }

  for (const c of candidates) {
    if (c.duplicateDismissed) {
      flags.set(c.id, { duplicateOf: null, matchHotelId: null, matchReason: null })
      continue
    }
    const hotelMatch = hotels
      .map((h) => ({ hotel: h, reason: matchReason(c, h) }))
      .find((m) => m.reason !== null)
    if (hotelMatch) {
      flags.set(c.id, { duplicateOf: null, matchHotelId: hotelMatch.hotel.id, matchReason: hotelMatch.reason })
      continue
    }
    const primary = primaries.get(find(c.id)) as DedupeCandidate
    flags.set(
      c.id,
      primary.id === c.id
        ? { duplicateOf: null, matchHotelId: null, matchReason: null }
        : { duplicateOf: primary.id, matchHotelId: null, matchReason: matchReason(c, primary) ?? 'name_distance' },
    )
  }
  return flags
}
