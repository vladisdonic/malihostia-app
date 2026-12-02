import { describe, expect, it } from 'vitest'
import {
  buildSurroundingsQuery,
  classifyPoi,
  driveMinutes,
  formatDistance,
  roundMeters,
  surroundingsSuggestions,
  walkMinutes,
  type Poi,
  type PoiKind,
} from './surroundings'

const HOTEL = { lat: 49.0, lng: 19.6 }
/** A point `m` metres north of the hotel. */
const north = (m: number) => ({ lat: HOTEL.lat + m / 111_195, lng: HOTEL.lng })
let seq = 0
const poi = (kind: PoiKind, m: number, name: string | null = null): Poi => ({ kind, ref: `node/${++seq}`, name, ...north(m) })
const byKey = (pois: Poi[]) => Object.fromEntries(surroundingsSuggestions(HOTEL, pois).map((s) => [s.key, s]))

describe('classifyPoi', () => {
  const el = (tags: Record<string, string>, extra: object = { lat: 49, lon: 19 }) => classifyPoi({ type: 'node', id: 1, tags, ...extra })

  it('maps tags to one kind', () => {
    expect(el({ amenity: 'pharmacy', name: ' Dr.Max ' })).toEqual({ kind: 'pharmacy', ref: 'node/1', name: 'Dr.Max', lat: 49, lng: 19 })
    expect(el({ shop: 'supermarket' })?.kind).toBe('grocery')
    expect(el({ shop: 'convenience' })?.kind).toBe('grocery')
    expect(el({ amenity: 'hospital', emergency: 'yes' })?.kind).toBe('emergency')
    expect(el({ healthcare: 'hospital', emergency: 'yes' })?.kind).toBe('emergency')
    expect(el({ amenity: 'doctors', 'healthcare:speciality': 'general;paediatrics' })?.kind).toBe('pediatrician')
    expect(el({ railway: 'station' })?.kind).toBe('train')
    expect(el({ railway: 'halt' })?.kind).toBe('train')
    expect(el({ highway: 'bus_stop' })?.kind).toBe('stop')
    expect(el({ public_transport: 'platform' })?.kind).toBe('stop')
    expect(el({ tourism: 'zoo' })?.kind).toBe('attraction')
    expect(el({ leisure: 'water_park' })?.kind).toBe('attraction')
    expect(el({ sport: 'climbing_adventure' })?.kind).toBe('attraction')
    expect(el({ natural: 'cave_entrance', tourism: 'attraction' })?.kind).toBe('attraction')
    expect(el({ aerialway: 'magic_carpet' })?.kind).toBe('kids_ski')
    expect(el({ 'piste:type': 'sled' })?.kind).toBe('kids_ski')
    expect(el({ 'piste:type': 'downhill', 'piste:difficulty': 'novice' })?.kind).toBe('kids_ski')
  })

  it('uses the centre of ways and skips everything else', () => {
    expect(classifyPoi({ type: 'way', id: 7, center: { lat: 1, lon: 2 }, tags: { amenity: 'pharmacy' } })).toMatchObject({ ref: 'way/7', lat: 1, lng: 2, name: null })
    expect(el({ amenity: 'hospital' })).toBeNull()
    expect(el({ railway: 'station', station: 'funicular' })).toBeNull()
    expect(el({ natural: 'cave_entrance' })).toBeNull()
    expect(el({ 'piste:type': 'downhill', 'piste:difficulty': 'easy' })).toBeNull()
    expect(el({ amenity: 'pharmacy' }, {})).toBeNull()
    expect(classifyPoi({ type: 'node', id: 1, lat: 1, lon: 1 })).toBeNull()
  })
})

describe('estimates', () => {
  it('rounds and converts distances', () => {
    expect(roundMeters(10)).toBe(50)
    expect(roundMeters(824)).toBe(800)
    expect(walkMinutes(0)).toBe(1)
    expect(walkMinutes(800)).toBe(13)
    expect(walkMinutes(10_000)).toBe(120)
    expect(driveMinutes(10_000)).toBe(20)
    expect(driveMinutes(100_000)).toBe(120)
    expect(formatDistance(349)).toBe('~350 m')
    expect(formatDistance(1_240)).toBe('~1,2 km')
    expect(formatDistance(14_400)).toBe('~14 km')
  })

  it('builds one bbox query with a margin', () => {
    const q = buildSurroundingsQuery({ north: 49.2, south: 49.0, east: 19.8, west: 19.4 })
    expect(q).toContain('[out:json]')
    expect(q).toContain('nwr["amenity"="pharmacy"](48.73051,18.98840,49.46949,20.21160);')
    expect(q.trim().endsWith('out tags center;')).toBe(true)
  })
})

describe('surroundingsSuggestions', () => {
  it('fills distances and estimates from the nearest POI', () => {
    const s = byKey([
      poi('pharmacy', 2_000),
      poi('pharmacy', 340, 'Lekáreň Pod Lipou'),
      poi('grocery', 1_240),
      poi('train', 800, 'Liptovský Mikuláš'),
      poi('emergency', 10_000, 'NsP Liptovský Mikuláš'),
      poi('pediatrician', 5_000),
      poi('stop', 200, 'Centrum'),
      poi('attraction', 20_000, 'Aquapark'),
      poi('kids_ski', 4_000),
    ])
    expect(s.pharmacy_distance_m).toMatchObject({ value: 350, detail: 'Lekáreň Pod Lipou', evidence: '~350 m vzdušnou čiarou – Lekáreň Pod Lipou (OpenStreetMap)' })
    expect(s.pharmacy_distance_m.sourceRef).toMatch(/^node\/\d+$/)
    expect(s.grocery_distance_m).toMatchObject({ value: 1_250, detail: null, evidence: '~1,2 km vzdušnou čiarou (OpenStreetMap)' })
    expect(s.train_station_min).toMatchObject({ value: 13, detail: 'Liptovský Mikuláš', evidence: 'odhad pešo, ~800 m vzdušnou čiarou – Liptovský Mikuláš (OpenStreetMap)' })
    expect(s.er_distance_min).toMatchObject({ value: 20, evidence: 'odhad autom, ~10 km vzdušnou čiarou – NsP Liptovský Mikuláš (OpenStreetMap)' })
    expect(s.pediatrician_min).toMatchObject({ value: 12, detail: null })
    expect(s.public_transport).toMatchObject({ value: true, detail: 'zastávka Centrum, ~200 m' })
    expect(s.attractions_nearby).toMatchObject({ value: true, detail: 'Aquapark, ~20 km' })
    expect(s.winter_kids_ski).toMatchObject({ value: true, detail: '~4,0 km' })
  })

  it('leaves everything unknown when OSM has nothing near', () => {
    const s = byKey([poi('pharmacy', 40_000), poi('attraction', 26_000), poi('kids_ski', 6_000), poi('stop', 5_000)])
    expect(s).toEqual({})
  })

  it('says "no" to public transport only where stops are mapped nearby', () => {
    expect(byKey([poi('stop', 2_000, 'Ves')]).public_transport).toMatchObject({ value: false, detail: 'najbližšia zastávka Ves, ~2,0 km' })
  })

  it('caps long names', () => {
    const s = byKey([poi('pharmacy', 100, 'x'.repeat(400))])
    expect(s.pharmacy_distance_m.detail).toHaveLength(300)
    expect(s.pharmacy_distance_m.evidence.length).toBeLessThanOrEqual(300)
  })
})
