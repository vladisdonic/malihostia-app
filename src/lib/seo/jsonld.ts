import { sk } from '@/copy/sk'
import type { HotelDetail, HotelSummary } from '@/lib/catalog/queries'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import type { Faq } from './content-schema'
import { absoluteUrl } from './metadata'

export type StructuredData = Record<string, unknown>

/** Never let editorial text terminate a script element. */
export function serializeJsonLd(data: StructuredData | StructuredData[]): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}

export function siteJsonLd(): StructuredData[] {
  return [
    { '@context': 'https://schema.org', '@type': 'Organization', '@id': absoluteUrl('/#organization'), name: sk.brand.name, url: absoluteUrl('/') },
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': absoluteUrl('/#website'), name: sk.brand.name, url: absoluteUrl('/'), inLanguage: 'sk-SK', publisher: { '@id': absoluteUrl('/#organization') }, potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: absoluteUrl('/hladat?region={region}') }, 'query-input': 'required name=region' } },
  ]
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): StructuredData {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: absoluteUrl(item.path) })) }
}

export function faqJsonLd(faq: Faq): StructuredData {
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(({ question, answer }) => ({ '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer } })) }
}

export function itemListJsonLd(hotels: HotelSummary[]): StructuredData {
  const real = hotels.filter((h) => h.isDemo === false)
  return { '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: real.length, itemListOrder: 'https://schema.org/ItemListUnordered', itemListElement: real.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.name, url: absoluteUrl(`/hotel/${h.slug}`) })) }
}

export function hotelJsonLd(hotel: HotelDetail): StructuredData | null {
  if (hotel.isDemo !== false) return null
  const amenities = hotel.categories.flatMap((c) => c.parameters)
    .filter((p) => !p.attribute.isPremium && p.value !== null && p.verification !== 'unknown')
    .map((p) => ({ '@type': 'LocationFeatureSpecification', name: p.label, value: typeof p.value === 'boolean' ? p.value : formatAttributeValue(p.attribute, p.value, p.detail) }))
  return {
    '@context': 'https://schema.org', '@type': hotel.propertyType === 'hotel' ? 'Hotel' : 'LodgingBusiness',
    '@id': absoluteUrl(`/hotel/${hotel.slug}#hotel`), url: absoluteUrl(`/hotel/${hotel.slug}`), name: hotel.name,
    ...(hotel.shortDescription ? { description: hotel.shortDescription } : {}),
    address: { '@type': 'PostalAddress', addressLocality: hotel.city, addressRegion: hotel.region.name, addressCountry: 'SK', ...(hotel.address ? { streetAddress: hotel.address } : {}) },
    ...(hotel.lat !== null && hotel.lng !== null ? { geo: { '@type': 'GeoCoordinates', latitude: hotel.lat, longitude: hotel.lng } } : {}),
    ...(hotel.stars ? { starRating: { '@type': 'Rating', ratingValue: hotel.stars } } : {}),
    ...(hotel.priceFrom !== null ? { priceRange: sk.seo.priceFrom(hotel.priceFrom) } : {}),
    ...(hotel.photos.length ? { image: hotel.photos.map((p) => p.url) } : {}),
    ...(hotel.reviewCount > 0 && hotel.rating !== null ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: hotel.rating, reviewCount: hotel.reviewCount, bestRating: 5, worstRating: 1 } } : {}),
    ...(amenities.length ? { amenityFeature: amenities } : {}),
  }
}
