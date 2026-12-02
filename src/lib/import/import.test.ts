import { describe, expect, it } from 'vitest'
import { computeDuplicates, isSharedDomain, matchReason, nameSimilarity, normalizeName, type DedupeCandidate, type Matchable } from './dedupe'
import { boundsOf, distanceMeters, pointInBoundary, type Boundary } from './geo'
import { boundaryFromRelation, completeness, locate, resolveCandidate } from './locate'
import { normalizeOsmElement, normalizeWebsite, parseStars, type CandidateInput, type OsmElement } from './osm-normalize'
import { candidateChanged, planImport, type ResolvedCandidate, type StoredCandidate } from './plan-import'

const square = (south: number, west: number, north: number, east: number) => [
  { lat: south, lng: west },
  { lat: south, lng: east },
  { lat: north, lng: east },
  { lat: north, lng: west },
  { lat: south, lng: west },
]

describe('geo', () => {
  // Outer 0–10 with a hole 4–6, the outer ring split into two ways like OSM relations.
  const outer = square(0, 0, 10, 10)
  const withHole: Boundary = [outer.slice(0, 3), outer.slice(2), square(4, 4, 6, 6)]

  it('uses the even-odd rule over unjoined ways', () => {
    expect(pointInBoundary({ lat: 2, lng: 2 }, withHole)).toBe(true)
    expect(pointInBoundary({ lat: 5, lng: 5 }, withHole)).toBe(false)
    expect(pointInBoundary({ lat: 11, lng: 5 }, withHole)).toBe(false)
    expect(pointInBoundary({ lat: 5, lng: -1 }, withHole)).toBe(false)
    // A ray through a shared vertex is counted once.
    expect(pointInBoundary({ lat: 10 - 1e-9, lng: 5 }, withHole)).toBe(true)
  })

  it('measures distances and bounds', () => {
    expect(distanceMeters({ lat: 49, lng: 19.6 }, { lat: 49, lng: 19.6 })).toBe(0)
    const d = distanceMeters({ lat: 49.08, lng: 19.61 }, { lat: 49.081, lng: 19.61 })
    expect(d).toBeGreaterThan(110)
    expect(d).toBeLessThan(112)
    expect(boundsOf([withHole])).toEqual({ north: 10, south: 0, east: 10, west: 0 })
    expect(boundsOf([])).toBeNull()
  })
})

describe('normalizeOsmElement', () => {
  const base: OsmElement = {
    type: 'way',
    id: 42,
    center: { lat: 49.08, lon: 19.61 },
    tags: {
      tourism: 'guest_house',
      name: '  Penzión   Pod Lipou ',
      stars: '3S',
      website: 'www.podlipou.sk; https://facebook.com/podlipou',
      'contact:phone': '+421 44 123 45 67;+421 900 000 000',
      email: 'Info@PodLipou.sk',
      'addr:street': 'Hlavná',
      'addr:housenumber': '12',
      'addr:postcode': '031 01',
      'addr:city': 'Liptovský Mikuláš',
    },
  }

  it('maps the fields we import', () => {
    expect(normalizeOsmElement(base)).toEqual({
      sourceRef: 'way/42',
      name: 'Penzión Pod Lipou',
      propertyType: 'penzion',
      stars: 3,
      city: 'Liptovský Mikuláš',
      address: 'Hlavná 12, 031 01 Liptovský Mikuláš',
      lat: 49.08,
      lng: 19.61,
      website: 'https://www.podlipou.sk/',
      websiteDomain: 'podlipou.sk',
      phone: '+421 44 123 45 67',
      email: 'info@podlipou.sk',
      rawTags: base.tags,
    })
  })

  it('uses addr:place in villages and node coordinates', () => {
    const c = normalizeOsmElement({
      type: 'node',
      id: 7,
      lat: 49.1,
      lon: 19.3,
      tags: { tourism: 'chalet', 'name:sk': 'Chata Hôrka', 'addr:place': 'Bešeňová', 'addr:conscriptionnumber': '123' },
    })
    expect(c).toMatchObject({ sourceRef: 'node/7', propertyType: 'chata', name: 'Chata Hôrka', city: 'Bešeňová', address: 'Bešeňová 123', lat: 49.1, lng: 19.3 })
    expect(c).toMatchObject({ stars: null, website: null, websiteDomain: null, phone: null, email: null })
  })

  it('drops unusable elements and values', () => {
    expect(normalizeOsmElement({ type: 'node', id: 1, lat: 1, lon: 1, tags: { tourism: 'hostel', name: 'Hostel' } })).toBeNull()
    expect(normalizeOsmElement({ type: 'node', id: 1, lat: 1, lon: 1 })).toBeNull()
    expect(normalizeOsmElement({ type: 'node', id: 1, lat: 1, lon: 1, tags: { tourism: 'hotel', name: 'X' } })).toBeNull()
    expect(normalizeOsmElement({ type: 'node', id: 1, lat: 1, lon: 1, tags: { tourism: 'hotel', name: 'X'.repeat(121) } })).toBeNull()
    expect(normalizeOsmElement({ type: 'way', id: 1, tags: { tourism: 'hotel', name: 'Bez polohy' } })).toBeNull()
    const c = normalizeOsmElement({
      type: 'node',
      id: 2,
      lat: 1,
      lon: 1,
      tags: { tourism: 'hotel', name: 'Hotel', phone: '0'.repeat(41), email: 'not-an-email', 'addr:street': 'x'.repeat(301) },
    })
    expect(c).toMatchObject({ phone: null, email: null, address: null })
  })

  it('normalizes websites and stars', () => {
    expect(normalizeWebsite(null)).toBeNull()
    expect(normalizeWebsite('http://Hotel.SK/leto')).toEqual({ website: 'http://hotel.sk/leto', domain: 'hotel.sk' })
    expect(normalizeWebsite('mailto:info@hotel.sk')).toBeNull()
    expect(normalizeWebsite('https://localhost')).toBeNull()
    expect(normalizeWebsite('https://user:pw@hotel.sk')).toBeNull()
    expect(normalizeWebsite('https://exa mple.sk')).toBeNull()
    expect(normalizeWebsite(`https://hotel.sk/${'a'.repeat(300)}`)).toBeNull()
    expect(parseStars('4 superior')).toBe(4)
    expect(parseStars('6')).toBeNull()
    expect(parseStars(undefined)).toBeNull()
  })
})

describe('locate', () => {
  const lm = { name: 'okres Liptovský Mikuláš', boundary: [square(49, 19.4, 49.3, 20)] }
  const rk = { name: 'okres Ružomberok', boundary: [square(49, 19, 49.3, 19.4)] }
  const obec = { name: 'Bešeňová', boundary: [square(49.09, 19.42, 49.11, 19.46)] }
  const input: CandidateInput = {
    sourceRef: 'node/1',
    name: 'Hotel Test',
    propertyType: 'hotel',
    stars: null,
    city: null,
    address: null,
    lat: 49.1,
    lng: 19.44,
    website: null,
    websiteDomain: null,
    phone: null,
    email: null,
    rawTags: {},
  }
  const ctx = { districts: [lm, rk], municipalities: [obec], regionByDistrict: new Map([['okres Liptovský Mikuláš', 'region-liptov']]) }

  it('reads relation member geometries', () => {
    const rel: OsmElement = {
      type: 'relation',
      id: 1,
      tags: { name: 'okres X' },
      members: [
        { type: 'way', ref: 1, role: 'outer', geometry: [{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }] },
        { type: 'way', ref: 2, role: 'subarea', geometry: [{ lat: 0, lon: 0 }, { lat: 1, lon: 1 }] },
        { type: 'way', ref: 3, role: 'inner', geometry: [{ lat: 0, lon: 0 }] },
        { type: 'node', ref: 4, role: 'admin_centre' },
        { type: 'way', ref: 5, role: 'inner' },
      ],
    }
    expect(boundaryFromRelation(rel)).toEqual({ name: 'okres X', boundary: [[{ lat: 0, lng: 0 }, { lat: 1, lng: 1 }]] })
    expect(boundaryFromRelation({ ...rel, members: undefined })).toBeNull()
    expect(boundaryFromRelation({ ...rel, tags: {} })).toBeNull()
    expect(boundaryFromRelation({ ...rel, type: 'way' })).toBeNull()
  })

  it('places candidates into district, region and municipality', () => {
    expect(locate({ lat: 50, lng: 19 }, [lm])).toBeNull()
    expect(resolveCandidate(input, ctx)).toMatchObject({ district: 'okres Liptovský Mikuláš', regionId: 'region-liptov', city: 'Bešeňová' })
    expect(resolveCandidate({ ...input, city: 'Iné', lng: 19.2 }, ctx)).toMatchObject({ district: 'okres Ružomberok', regionId: null, city: 'Iné' })
    expect(resolveCandidate({ ...input, lat: 48 }, ctx)).toMatchObject({ district: null, regionId: null, city: null })
    expect(completeness(input)).toBe(0)
    expect(completeness({ ...input, stars: 3, website: 'https://a.sk/', phone: '1' })).toBe(3)
  })
})

describe('dedupe', () => {
  const place = (over: Partial<Matchable>): Matchable => ({ id: 'x', name: 'Pod Lipou', lat: 49.08, lng: 19.61, websiteDomain: null, ...over })

  it('normalizes names and compares them', () => {
    expect(normalizeName('Penzión „Pod Lipou“ ***')).toBe('pod lipou')
    expect(normalizeName('Hotel')).toBe('')
    expect(nameSimilarity('Penzión Pod Lipou', 'Pod lipou')).toBe(1)
    expect(nameSimilarity('Hotel', 'Chata')).toBe(0)
    expect(nameSimilarity('Hotel A', 'Hotel B')).toBe(0)
    expect(nameSimilarity('Pod Lipou', 'Pod Lipov')).toBeGreaterThanOrEqual(0.8)
    expect(nameSimilarity('Pod Lipou', 'Jánošík')).toBeLessThan(0.3)
  })

  it('matches by own domain or by similar name nearby', () => {
    expect(matchReason(place({ websiteDomain: 'podlipou.sk' }), place({ name: 'Iné', lat: 48, websiteDomain: 'podlipou.sk' }))).toBe('domain')
    expect(matchReason(place({ websiteDomain: 'booking.com' }), place({ name: 'Iné', websiteDomain: 'booking.com' }))).toBeNull()
    expect(matchReason(place({ websiteDomain: 'sk-sk.facebook.com' }), place({ name: 'Iné', lat: 48, websiteDomain: 'sk-sk.facebook.com' }))).toBeNull()
    expect(isSharedDomain('booking.com')).toBe(true)
    expect(isSharedDomain('podlipou.sk')).toBe(false)
    expect(matchReason(place({}), place({ lat: 49.0805 }))).toBe('name_distance')
    expect(matchReason(place({}), place({ lat: 49.09 }))).toBeNull()
    expect(matchReason(place({}), place({ name: 'Jánošík' }))).toBeNull()
  })

  const cand = (over: Partial<DedupeCandidate>): DedupeCandidate => ({
    ...place({}),
    sourceRef: 'node/1',
    completeness: 0,
    duplicateDismissed: false,
    ...over,
  })

  it('links to existing hotels first, then groups candidates by completeness', () => {
    const flags = computeDuplicates(
      [
        cand({ id: 'a', sourceRef: 'node/1', completeness: 1 }),
        cand({ id: 'b', sourceRef: 'way/2', completeness: 1 }),
        cand({ id: 'c', sourceRef: 'node/3', completeness: 3, lat: 49.0801 }),
        cand({ id: 'd', sourceRef: 'node/4', name: 'Hotel Jánošík', websiteDomain: 'janosik.sk' }),
        cand({ id: 'e', sourceRef: 'node/5', duplicateDismissed: true }),
        cand({ id: 'f', sourceRef: 'node/6', name: 'Úplne iné', lat: 48 }),
      ],
      [{ id: 'h1', name: 'Iný názov', lat: 48.5, lng: 19, websiteDomain: 'janosik.sk' }],
    )
    expect(flags.get('c')).toEqual({ duplicateOf: null, matchHotelId: null, matchReason: null })
    expect(flags.get('a')).toEqual({ duplicateOf: 'c', matchHotelId: null, matchReason: 'name_distance' })
    expect(flags.get('b')).toEqual({ duplicateOf: 'c', matchHotelId: null, matchReason: 'name_distance' })
    expect(flags.get('d')).toEqual({ duplicateOf: null, matchHotelId: 'h1', matchReason: 'domain' })
    expect(flags.get('e')).toEqual({ duplicateOf: null, matchHotelId: null, matchReason: null })
    expect(flags.get('f')).toEqual({ duplicateOf: null, matchHotelId: null, matchReason: null })
  })

  it('breaks ties: ways before nodes, then by reference; transitive members keep a reason', () => {
    const flags = computeDuplicates(
      [
        cand({ id: 'n2', sourceRef: 'node/2' }),
        cand({ id: 'n1', sourceRef: 'node/1' }),
        cand({ id: 'w', sourceRef: 'way/9', name: 'Pod Lipou Liptov', websiteDomain: 'lipa.sk', lat: 48 }),
        cand({ id: 'n3', sourceRef: 'node/3', name: 'Iné', websiteDomain: 'lipa.sk', lat: 47 }),
      ],
      [],
    )
    expect(flags.get('n1')?.duplicateOf).toBeNull()
    expect(flags.get('n2')?.duplicateOf).toBe('n1')
    expect(flags.get('n3')).toEqual({ duplicateOf: 'w', matchHotelId: null, matchReason: 'domain' })
    expect(flags.get('w')?.duplicateOf).toBeNull()
  })

  it('falls back to a name reason for transitive group members', () => {
    // a–b share a domain, b–c are the same name nearby; a and c do not match directly.
    const flags = computeDuplicates(
      [
        cand({ id: 'a', sourceRef: 'node/1', name: 'Alfa', websiteDomain: 'x.sk', lat: 48, completeness: 5 }),
        cand({ id: 'b', sourceRef: 'node/2', name: 'Pod Lipou', websiteDomain: 'x.sk' }),
        cand({ id: 'c', sourceRef: 'node/3', name: 'Pod Lipou' }),
      ],
      [],
    )
    expect(flags.get('c')).toEqual({ duplicateOf: 'a', matchHotelId: null, matchReason: 'name_distance' })
  })
})

describe('planImport', () => {
  const resolved = (ref: string, over: Partial<ResolvedCandidate> = {}): ResolvedCandidate => ({
    sourceRef: ref,
    name: 'Hotel Test',
    propertyType: 'hotel',
    stars: null,
    city: 'Mesto',
    address: null,
    lat: 49,
    lng: 19,
    website: null,
    websiteDomain: null,
    phone: null,
    email: null,
    rawTags: { a: '1', b: '2' },
    district: 'okres X',
    regionId: 'r',
    ...over,
  })
  const stored = (ref: string, over: Partial<StoredCandidate> = {}): StoredCandidate => ({
    ...resolved(ref),
    id: `id-${ref}`,
    status: 'new',
    goneAt: null,
    ...over,
  })

  it('compares data fields and raw tags regardless of key order', () => {
    expect(candidateChanged(stored('node/1', { rawTags: { b: '2', a: '1' } }), resolved('node/1'))).toBe(false)
    expect(candidateChanged(stored('node/1'), resolved('node/1', { phone: '1' }))).toBe(true)
    expect(candidateChanged(stored('node/1'), resolved('node/1', { rawTags: { a: '1' } }))).toBe(true)
  })

  it('inserts, updates, keeps decisions and marks gone candidates', () => {
    const plan = planImport(
      [
        resolved('node/1'),
        resolved('node/1'),
        resolved('node/2', { name: 'Zmenený' }),
        resolved('node/3'),
        resolved('node/4', { name: 'Zmenený, ale rozhodnutý' }),
      ],
      [
        stored('node/2'),
        stored('node/3', { goneAt: '2026-09-01T00:00:00Z' }),
        stored('node/4', { status: 'rejected' }),
        stored('node/5'),
        stored('node/6', { goneAt: '2026-09-01T00:00:00Z' }),
      ],
    )
    expect(plan.insert.map((c) => c.sourceRef)).toEqual(['node/1'])
    expect(plan.update).toEqual([{ id: 'id-node/2', input: resolved('node/2', { name: 'Zmenený' }) }])
    expect(plan.touch).toEqual(['id-node/3', 'id-node/4'])
    expect(plan.gone).toEqual(['id-node/5'])
    expect(plan.stats).toEqual({ inserted: 1, updated: 1, unchanged: 1, decided: 1, gone: 1 })
  })
})
