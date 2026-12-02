export type LatLng = { lat: number; lng: number }

/**
 * A boundary as the raw member ways of an OSM relation (outer and inner).
 * Ways do not need to be joined into rings: the even-odd rule counts ray
 * crossings over every edge, which handles holes and split rings alike as
 * long as the boundary as a whole is closed.
 */
export type Boundary = LatLng[][]

export type Bounds = { north: number; south: number; east: number; west: number }

/** Even-odd ray casting (ray towards +lng); half-open edges avoid double counting shared vertices. */
export function pointInBoundary(point: LatLng, boundary: Boundary): boolean {
  let inside = false
  for (const line of boundary) {
    for (let i = 0; i + 1 < line.length; i++) {
      const a = line[i]
      const b = line[i + 1]
      if (a.lat > point.lat === b.lat > point.lat) continue
      const crossLng = a.lng + ((point.lat - a.lat) / (b.lat - a.lat)) * (b.lng - a.lng)
      if (point.lng < crossLng) inside = !inside
    }
  }
  return inside
}

const EARTH_RADIUS_M = 6_371_000

/** Great-circle distance in metres (haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Bounding box of all boundaries; null when there are no points. */
export function boundsOf(boundaries: Boundary[]): Bounds | null {
  let bounds: Bounds | null = null
  for (const boundary of boundaries) {
    for (const line of boundary) {
      for (const p of line) {
        bounds = bounds
          ? {
              north: Math.max(bounds.north, p.lat),
              south: Math.min(bounds.south, p.lat),
              east: Math.max(bounds.east, p.lng),
              west: Math.min(bounds.west, p.lng),
            }
          : { north: p.lat, south: p.lat, east: p.lng, west: p.lng }
      }
    }
  }
  return bounds
}
