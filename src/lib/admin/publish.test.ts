import { describe, expect, it } from 'vitest'
import { publishBlockers, type PublishBasics } from './publish'

const complete: PublishBasics = {
  name: 'Penzión Pri potoku',
  property_type: 'penzion',
  lat: 49.08,
  lng: 19.61,
  region_id: '00000000-0000-4000-8000-000000000001',
  city: 'Liptovský Mikuláš',
  website: 'https://pri-potoku.test',
  phone: null,
}

describe('publishBlockers', () => {
  it('lets a hotel with complete basics through', () => {
    expect(publishBlockers(complete)).toEqual([])
    expect(publishBlockers({ ...complete, website: null, phone: '+421 900 000 000' })).toEqual([])
  })

  it('names every missing basic', () => {
    expect(
      publishBlockers({ name: ' ', property_type: null, lat: null, lng: 19.6, region_id: null, city: '', website: null, phone: '  ' }),
    ).toEqual(['name', 'property_type', 'location', 'region', 'city', 'contact'])
  })

  it('needs both coordinates', () => {
    expect(publishBlockers({ ...complete, lng: null })).toEqual(['location'])
    expect(publishBlockers({ ...complete, lat: 0, lng: 0 })).toEqual([])
  })
})
