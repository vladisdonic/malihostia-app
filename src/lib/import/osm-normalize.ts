/** Overpass JSON element (`out tags center` for POIs, `out geom` for boundaries). */
export type OsmElement = {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
  members?: { type: string; ref: number; role: string; geometry?: { lat: number; lon: number }[] }[]
}

export type ImportPropertyType = 'hotel' | 'penzion' | 'chata'

/** OSM tourism=* values we import, mapped to hotels.property_type. */
export const OSM_TOURISM_TYPES: Record<string, ImportPropertyType> = {
  hotel: 'hotel',
  guest_house: 'penzion',
  chalet: 'chata',
}

export type CandidateInput = {
  sourceRef: string
  name: string
  propertyType: ImportPropertyType
  stars: number | null
  /** From addr:* only; the import fills the municipality from boundaries when missing. */
  city: string | null
  address: string | null
  lat: number
  lng: number
  website: string | null
  websiteDomain: string | null
  phone: string | null
  email: string | null
  rawTags: Record<string, string>
}

const NAME_MAX = 120

function firstValue(tags: Record<string, string>, keys: string[]): string | null {
  for (const key of keys) {
    const value = tags[key]?.split(';')[0]?.trim()
    if (value) return value
  }
  return null
}

/** "www.hotel.sk/" → https://www.hotel.sk/ + "hotel.sk"; anything that is not a plain http(s) URL is dropped. */
export function normalizeWebsite(raw: string | null): { website: string; domain: string } | null {
  if (!raw) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (!url.hostname.includes('.') || url.username || url.password) return null
  const website = url.toString()
  if (website.length > 300) return null
  return { website, domain: url.hostname.toLowerCase().replace(/^www\./, '') }
}

/** OSM stars ("4", "3S", "4 superior") → 1–5. */
export function parseStars(raw: string | undefined): number | null {
  const n = Number.parseInt(raw ?? '', 10)
  return n >= 1 && n <= 5 ? n : null
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function formatAddress(tags: Record<string, string>): string | null {
  const street = tags['addr:street'] ?? tags['addr:place'] ?? null
  const number = tags['addr:housenumber'] ?? tags['addr:conscriptionnumber'] ?? null
  const line1 = [street, number].filter(Boolean).join(' ')
  const line2 = [tags['addr:postcode'], tags['addr:city']].filter(Boolean).join(' ')
  const address = [line1, line2].filter(Boolean).join(', ')
  return address && address.length <= 300 ? address : null
}

/** One Overpass element → import candidate, or null when it is not usable (wrong type, no name, no position). */
export function normalizeOsmElement(el: OsmElement): CandidateInput | null {
  const tags = el.tags ?? {}
  const propertyType = OSM_TOURISM_TYPES[tags.tourism ?? '']
  if (!propertyType) return null

  const name = (tags.name ?? tags['name:sk'] ?? '').replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > NAME_MAX) return null

  const lat = el.lat ?? el.center?.lat
  const lng = el.lon ?? el.center?.lon
  if (lat === undefined || lng === undefined) return null

  const site = normalizeWebsite(firstValue(tags, ['website', 'contact:website', 'url']))
  const phone = firstValue(tags, ['phone', 'contact:phone', 'contact:mobile'])
  const email = firstValue(tags, ['email', 'contact:email'])

  return {
    sourceRef: `${el.type}/${el.id}`,
    name,
    propertyType,
    stars: parseStars(tags.stars),
    // Villages without street names use addr:place for the municipality.
    city: firstValue(tags, ['addr:city', 'addr:place']),
    address: formatAddress(tags),
    lat,
    lng,
    website: site?.website ?? null,
    websiteDomain: site?.domain ?? null,
    phone: phone && phone.length <= 40 ? phone : null,
    email: email && email.length <= 200 && EMAIL_RE.test(email) ? email.toLowerCase() : null,
    rawTags: tags,
  }
}
