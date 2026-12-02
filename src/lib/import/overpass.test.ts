import { describe, expect, it } from 'vitest'
import { computeDuplicates } from './dedupe'
import { completeness } from './locate'
import type { OsmElement } from './osm-normalize'
import { buildOverpassQuery, prepareCandidates } from './overpass'
import { planImport } from './plan-import'
import fixture from './fixtures/overpass-region.json'

const elements = fixture.elements as unknown as OsmElement[]
const LIPTOV = ['okres Liptovský Mikuláš', 'okres Ružomberok']

describe('buildOverpassQuery', () => {
  it('asks for district and municipality boundaries and the three tourism types', () => {
    const q = buildOverpassQuery(['okres Liptovský Mikuláš', 'okres A.(B)'])
    expect(q).toContain('[admin_level=6][name~"^(okres Liptovský Mikuláš|okres A\\.\\(B\\))$"]')
    expect(q).toContain('rel(area.da)[boundary=administrative][admin_level=8];')
    expect(q).toContain('nwr(area.da)[tourism~"^(hotel|guest_house|chalet)$"];')
  })
})

describe('prepareCandidates', () => {
  it('keeps typed, named places inside the region districts', () => {
    const prepared = prepareCandidates(elements, [...LIPTOV, 'okres Neexistujúci'], 'region-liptov')
    expect(prepared.candidates.map((c) => [c.sourceRef, c.district, c.city, c.regionId])).toEqual([
      ['node/101', 'okres Liptovský Mikuláš', 'Testovská Lehota', 'region-liptov'],
      ['way/102', 'okres Liptovský Mikuláš', 'Testovská Lehota', 'region-liptov'],
      ['node/103', 'okres Ružomberok', 'Fiktívna Ves', 'region-liptov'],
      ['node/104', 'okres Liptovský Mikuláš', null, 'region-liptov'],
    ])
    // other district, hostel, unnamed hotel
    expect(prepared.skipped).toBe(3)
    expect(prepared.missingDistricts).toEqual(['okres Neexistujúci'])
    expect(prepared.bounds).toEqual({ north: 49.3, south: 49, east: 20, west: 19 })
  })

  it('ignores boundary relations without geometry', () => {
    const prepared = prepareCandidates([{ type: 'relation', id: 9, tags: { boundary: 'administrative', admin_level: '8', name: 'X' } }], LIPTOV, null)
    expect(prepared).toEqual({ candidates: [], missingDistricts: LIPTOV, bounds: null, skipped: 0 })
    const noDistrict = prepareCandidates([{ type: 'relation', id: 9, tags: { boundary: 'administrative', admin_level: '6', name: 'X' } }], LIPTOV, null)
    expect(noDistrict.missingDistricts).toEqual(LIPTOV)
  })

  it('feeds a dry run: first import inserts everything and flags the duplicate pair', () => {
    const { candidates } = prepareCandidates(elements, LIPTOV, 'region-liptov')
    const plan = planImport(candidates, [])
    expect(plan.stats).toEqual({ inserted: 4, updated: 0, unchanged: 0, decided: 0, gone: 0 })

    const flags = computeDuplicates(
      plan.insert.map((c) => ({ ...c, id: c.sourceRef, completeness: completeness(c), duplicateDismissed: false })),
      [],
    )
    const flagged = [...flags].filter(([, f]) => f.duplicateOf).map(([id, f]) => [id, f.duplicateOf])
    // way/102 has city + phone, node/101 only a website: the more complete way wins.
    expect(flagged).toEqual([['node/101', 'way/102']])
  })
})
