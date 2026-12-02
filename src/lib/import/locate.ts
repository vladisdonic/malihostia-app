import { pointInBoundary, type Boundary, type LatLng } from './geo'
import type { CandidateInput, OsmElement } from './osm-normalize'
import type { ResolvedCandidate } from './plan-import'

export type NamedBoundary = { name: string; boundary: Boundary }

/** Member way geometries of an OSM boundary relation (`out geom`). */
export function boundaryFromRelation(el: OsmElement): NamedBoundary | null {
  const name = el.tags?.name
  if (el.type !== 'relation' || !name) return null
  const boundary = (el.members ?? [])
    .filter((m) => m.type === 'way' && (m.role === 'outer' || m.role === 'inner') && m.geometry && m.geometry.length > 1)
    .map((m) => (m.geometry ?? []).map((p) => ({ lat: p.lat, lng: p.lon })))
  return boundary.length ? { name, boundary } : null
}

export function locate(point: LatLng, areas: NamedBoundary[]): string | null {
  return areas.find((a) => pointInBoundary(point, a.boundary))?.name ?? null
}

export type LocateContext = {
  districts: NamedBoundary[]
  municipalities: NamedBoundary[]
  /** District name → region id (null = district not mapped to a region yet). */
  regionByDistrict: Map<string, string | null>
}

/** Places a candidate into its district, region and (when addr:* has none) municipality. */
export function resolveCandidate(c: CandidateInput, ctx: LocateContext): ResolvedCandidate {
  const district = locate(c, ctx.districts)
  return {
    ...c,
    city: c.city ?? locate(c, ctx.municipalities),
    district,
    regionId: district ? (ctx.regionByDistrict.get(district) ?? null) : null,
  }
}

/** Filled optional fields; picks the primary among duplicates. */
export function completeness(c: CandidateInput): number {
  return [c.stars, c.city, c.address, c.website, c.phone, c.email].filter((v) => v !== null).length
}
