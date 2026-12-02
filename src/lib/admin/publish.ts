// Minimum a hotel needs before it goes public. Scores may still be "Málo
// údajov" – a published hotel only has to be findable (map, region, city)
// and bookable (web or phone).

export type PublishBlocker = 'name' | 'property_type' | 'location' | 'region' | 'city' | 'contact'

export interface PublishBasics {
  name: string | null
  property_type: string | null
  lat: number | null
  lng: number | null
  region_id: string | null
  city: string | null
  website: string | null
  phone: string | null
}

const filled = (v: string | null) => Boolean(v?.trim())

export function publishBlockers(h: PublishBasics): PublishBlocker[] {
  const blockers: PublishBlocker[] = []
  if (!filled(h.name)) blockers.push('name')
  if (!filled(h.property_type)) blockers.push('property_type')
  if (h.lat === null || h.lng === null) blockers.push('location')
  if (!filled(h.region_id)) blockers.push('region')
  if (!filled(h.city)) blockers.push('city')
  if (!filled(h.website) && !filled(h.phone)) blockers.push('contact')
  return blockers
}
