import { boundsOf, type Bounds } from './geo'
import { boundaryFromRelation, resolveCandidate, type NamedBoundary } from './locate'
import { normalizeOsmElement, OSM_TOURISM_TYPES, type OsmElement } from './osm-normalize'
import type { ResolvedCandidate } from './plan-import'

/** In Slovak OSM data a district (okres) is admin_level 6 and a municipality (obec) 8. */
export const DISTRICT_ADMIN_LEVEL = '6'
export const MUNICIPALITY_ADMIN_LEVEL = '8'

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&')
}

/**
 * One Overpass query for a region: district boundaries, municipality
 * boundaries inside them (to fill missing addr:city) and the POIs.
 */
export function buildOverpassQuery(districts: readonly string[]): string {
  const names = districts.map(escapeRegex).join('|')
  const tourism = Object.keys(OSM_TOURISM_TYPES).join('|')
  return [
    '[out:json][timeout:180];',
    'area["ISO3166-1"="SK"][admin_level=2]->.sk;',
    `rel(area.sk)[boundary=administrative][admin_level=${DISTRICT_ADMIN_LEVEL}][name~"^(${names})$"]->.d;`,
    '.d out geom;',
    '.d map_to_area->.da;',
    `rel(area.da)[boundary=administrative][admin_level=${MUNICIPALITY_ADMIN_LEVEL}];`,
    'out geom;',
    `nwr(area.da)[tourism~"^(${tourism})$"];`,
    'out tags center;',
  ].join('\n')
}

export type PreparedImport = {
  candidates: ResolvedCandidate[]
  /** Districts requested but missing in the response (typo in regions.ts or renamed in OSM). */
  missingDistricts: string[]
  bounds: Bounds | null
  skipped: number
}

/** Overpass response → located candidates of one region (points outside its districts are dropped). */
export function prepareCandidates(elements: OsmElement[], districtNames: readonly string[], regionId: string | null): PreparedImport {
  const wanted = new Set(districtNames)
  const districts: NamedBoundary[] = []
  const municipalities: NamedBoundary[] = []
  const pois: OsmElement[] = []

  for (const el of elements) {
    const level = el.tags?.boundary === 'administrative' ? el.tags.admin_level : undefined
    if (level === DISTRICT_ADMIN_LEVEL) {
      const b = boundaryFromRelation(el)
      if (b && wanted.has(b.name)) districts.push(b)
    } else if (level === MUNICIPALITY_ADMIN_LEVEL) {
      const b = boundaryFromRelation(el)
      if (b) municipalities.push(b)
    } else if (el.tags?.tourism) {
      pois.push(el)
    }
  }

  const regionByDistrict = new Map(districts.map((d) => [d.name, regionId]))
  const candidates: ResolvedCandidate[] = []
  let skipped = 0
  for (const el of pois) {
    const input = normalizeOsmElement(el)
    const resolved = input && resolveCandidate(input, { districts, municipalities, regionByDistrict })
    if (resolved?.district) candidates.push(resolved)
    else skipped++
  }

  return {
    candidates,
    missingDistricts: districtNames.filter((n) => !districts.some((d) => d.name === n)),
    bounds: boundsOf(districts.map((d) => d.boundary)),
    skipped,
  }
}
