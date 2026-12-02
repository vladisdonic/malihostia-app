import { distanceMeters, type Bounds, type LatLng } from './geo'
import type { OsmElement } from './osm-normalize'

// Surroundings parameters computed from OpenStreetMap geodata (import phase 2).
// Distances are straight lines;
// travel times are rough estimates from them, and every `evidence` says so.
// Absence in OSM is not evidence: nothing found stays unknown, and "no" is
// only suggested for public transport where stops are mapped nearby.

export type PoiKind = 'pharmacy' | 'grocery' | 'emergency' | 'pediatrician' | 'train' | 'stop' | 'attraction' | 'kids_ski'

export type Poi = { kind: PoiKind; ref: string; name: string | null; lat: number; lng: number }

export type SurroundingsKey =
  | 'pharmacy_distance_m'
  | 'grocery_distance_m'
  | 'train_station_min'
  | 'er_distance_min'
  | 'pediatrician_min'
  | 'public_transport'
  | 'attractions_nearby'
  | 'winter_kids_ski'

export type SurroundingsSuggestion = {
  key: SurroundingsKey
  value: number | boolean
  /** Short public addition to the value ("Lekáreň Pod Lipou" → "Lekáreň Pod Lipou, 350 m"). */
  detail: string | null
  /** How the value was computed, for the editor and the evidence column. */
  evidence: string
  /** OSM element the value is based on ("node/123"). */
  sourceRef: string
}

/** POIs are searched within this distance of the hotels (the Overpass bbox margin). */
export const SEARCH_RADIUS_M = 30_000
/** Walking: streets are ~30 % longer than the straight line, 80 m per minute. */
export const WALK_DETOUR = 1.3
export const WALK_M_PER_MIN = 80
export const WALK_MAX_MIN = 120
/** Driving: roads ~40 % longer, 50 km/h average, plus a few minutes to park. */
export const DRIVE_DETOUR = 1.4
export const DRIVE_KMH = 50
export const DRIVE_OVERHEAD_MIN = 3
export const DRIVE_MAX_MIN = 120
/** "Verejná doprava do 10 minút pešo" ≈ 800 m. */
export const STOP_WALK_M = 800
/** A "no" for public transport needs some stops mapped nearby, otherwise it is a data gap. */
export const STOP_DENSITY_RADIUS_M = 3_000
/** "Atrakcie pre deti do 30 minút". */
export const ATTRACTION_RADIUS_M = 25_000
export const KIDS_SKI_RADIUS_M = 5_000
const ROUND_M = 50
const DETAIL_MAX = 300

const ATTRACTION_TOURISM = new Set(['zoo', 'theme_park', 'aquarium'])
const KIDS_LIFTS = new Set(['magic_carpet', 'rope_tow', 'platter'])
const GROCERY_SHOPS = new Set(['supermarket', 'convenience'])

/** One POI kind per element; the most specific wins. */
export function classifyPoi(el: OsmElement): Poi | null {
  const tags = el.tags ?? {}
  const lat = el.lat ?? el.center?.lat
  const lng = el.lon ?? el.center?.lon
  if (lat === undefined || lng === undefined) return null
  const kind = poiKind(tags)
  if (!kind) return null
  return { kind, ref: `${el.type}/${el.id}`, name: tags.name?.trim() || null, lat, lng }
}

function poiKind(t: Record<string, string>): PoiKind | null {
  if (t['healthcare:speciality']?.split(';').some((s) => s.trim() === 'paediatrics')) return 'pediatrician'
  if ((t.amenity === 'hospital' || t.healthcare === 'hospital') && t.emergency === 'yes') return 'emergency'
  if (t.amenity === 'pharmacy') return 'pharmacy'
  if (GROCERY_SHOPS.has(t.shop)) return 'grocery'
  if ((t.railway === 'station' || t.railway === 'halt') && t.station !== 'funicular') return 'train'
  if (t.highway === 'bus_stop' || t.public_transport === 'platform') return 'stop'
  if (ATTRACTION_TOURISM.has(t.tourism) || t.leisure === 'water_park' || t.sport === 'climbing_adventure') return 'attraction'
  if (t.natural === 'cave_entrance' && t.tourism === 'attraction') return 'attraction'
  if (KIDS_LIFTS.has(t.aerialway) || t['piste:type'] === 'sled') return 'kids_ski'
  if (t['piste:type'] === 'downhill' && t['piste:difficulty'] === 'novice') return 'kids_ski'
  return null
}

/** One Overpass query for every POI kind within the search radius around `bounds`. */
export function buildSurroundingsQuery(bounds: Bounds): string {
  const dLat = SEARCH_RADIUS_M / 111_320
  const dLng = SEARCH_RADIUS_M / (111_320 * Math.cos((((bounds.north + bounds.south) / 2) * Math.PI) / 180))
  const bbox = [bounds.south - dLat, bounds.west - dLng, bounds.north + dLat, bounds.east + dLng].map((n) => n.toFixed(5)).join(',')
  const filters = [
    'nwr["amenity"="pharmacy"]',
    'nwr["shop"~"^(supermarket|convenience)$"]',
    'nwr["amenity"="hospital"]["emergency"="yes"]',
    'nwr["healthcare"="hospital"]["emergency"="yes"]',
    'nwr["healthcare:speciality"~"paediatrics"]',
    'nwr["railway"~"^(station|halt)$"]',
    'node["highway"="bus_stop"]',
    'nwr["public_transport"="platform"]',
    'nwr["tourism"~"^(zoo|theme_park|aquarium)$"]',
    'nwr["leisure"="water_park"]',
    'nwr["sport"="climbing_adventure"]',
    'nwr["natural"="cave_entrance"]["tourism"="attraction"]',
    'nwr["aerialway"~"^(magic_carpet|rope_tow|platter)$"]',
    'nwr["piste:type"="sled"]',
    'nwr["piste:type"="downhill"]["piste:difficulty"="novice"]',
  ]
  return ['[out:json][timeout:180];', '(', ...filters.map((f) => `  ${f}(${bbox});`), ');', 'out tags center;'].join('\n')
}

type Nearest = { poi: Poi; distance: number }

function nearest(hotel: LatLng, pois: readonly Poi[], kind: PoiKind): Nearest | null {
  let best: Nearest | null = null
  for (const poi of pois) {
    if (poi.kind !== kind) continue
    const distance = distanceMeters(hotel, poi)
    if (distance <= SEARCH_RADIUS_M && (!best || distance < best.distance)) best = { poi, distance }
  }
  return best
}

export function roundMeters(m: number): number {
  return Math.max(ROUND_M, Math.round(m / ROUND_M) * ROUND_M)
}

export function walkMinutes(m: number): number {
  return Math.min(WALK_MAX_MIN, Math.max(1, Math.ceil((m * WALK_DETOUR) / WALK_M_PER_MIN)))
}

export function driveMinutes(m: number): number {
  return Math.min(DRIVE_MAX_MIN, Math.ceil(((m * DRIVE_DETOUR) / 1000 / DRIVE_KMH) * 60) + DRIVE_OVERHEAD_MIN)
}

/** "~350 m", "~1,2 km", "~14 km". */
export function formatDistance(m: number): string {
  if (m < 1000) return `~${roundMeters(m)} m`
  const km = Math.round(m / 100) / 10
  return `~${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`
}

const EVIDENCE_SUFFIX = '(OpenStreetMap)'

function clip(text: string, max = DETAIL_MAX): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`
}

function evidence(method: string, n: Nearest): string {
  return clip(`${method}${formatDistance(n.distance)} vzdušnou čiarou${n.poi.name ? ` – ${n.poi.name}` : ''} ${EVIDENCE_SUFFIX}`)
}

/** Suggestions for one hotel. Parameters without a defensible value are left out ("Nevieme"). */
export function surroundingsSuggestions(hotel: LatLng, pois: readonly Poi[]): SurroundingsSuggestion[] {
  const out: SurroundingsSuggestion[] = []
  const name = (n: Nearest) => (n.poi.name ? clip(n.poi.name) : null)
  const named = (n: Nearest) => clip(`${n.poi.name ? `${n.poi.name}, ` : ''}${formatDistance(n.distance)}`)
  const push = (key: SurroundingsKey, value: number | boolean, detail: string | null, method: string, n: Nearest) =>
    out.push({ key, value, detail, evidence: evidence(method, n), sourceRef: n.poi.ref })

  // Nothing within the search radius stays unknown: a missing POI may be a gap in OSM.
  const pharmacy = nearest(hotel, pois, 'pharmacy')
  if (pharmacy) push('pharmacy_distance_m', roundMeters(pharmacy.distance), name(pharmacy), '', pharmacy)
  const grocery = nearest(hotel, pois, 'grocery')
  if (grocery) push('grocery_distance_m', roundMeters(grocery.distance), name(grocery), '', grocery)
  const train = nearest(hotel, pois, 'train')
  if (train) push('train_station_min', walkMinutes(train.distance), name(train), 'odhad pešo, ', train)
  const er = nearest(hotel, pois, 'emergency')
  if (er) push('er_distance_min', driveMinutes(er.distance), name(er), 'odhad autom, ', er)
  const pediatrician = nearest(hotel, pois, 'pediatrician')
  if (pediatrician) push('pediatrician_min', driveMinutes(pediatrician.distance), name(pediatrician), 'odhad autom, ', pediatrician)

  // "No" only where stops are mapped nearby; elsewhere it could be missing data.
  const stop = nearest(hotel, pois, 'stop')
  if (stop && stop.distance <= STOP_WALK_M) push('public_transport', true, `zastávka ${named(stop)}`, 'zastávka ', stop)
  else if (stop && stop.distance <= STOP_DENSITY_RADIUS_M) push('public_transport', false, `najbližšia zastávka ${named(stop)}`, 'zastávka ', stop)

  const attraction = nearest(hotel, pois, 'attraction')
  if (attraction && attraction.distance <= ATTRACTION_RADIUS_M) push('attractions_nearby', true, named(attraction), '', attraction)
  const ski = nearest(hotel, pois, 'kids_ski')
  if (ski && ski.distance <= KIDS_SKI_RADIUS_M) push('winter_kids_ski', true, named(ski), '', ski)

  return out
}
