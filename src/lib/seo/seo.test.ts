import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/sentry/capture-error', () => ({ captureError: vi.fn() }))
import type { HotelDetail } from '@/lib/catalog/queries'
import { readAll } from '@/lib/catalog/queries'
import type { AttributeDefinition } from '@/lib/domain/types'
import { hotelJsonLd, serializeJsonLd, itemListJsonLd, faqJsonLd } from './jsonld'
import { landingContentSchema } from './content-schema'
import { languageAlternates, pageMetadata } from './metadata'
import { sitemapXml, sitemapIndex } from './sitemaps'
import { defaultRegionContent } from './content'
import { JsonLd } from '@/components/seo/JsonLd'

const attr: AttributeDefinition = { key: 'pool', categoryKey: 'water', label: 'Bazén', valueType: 'bool', isPremium: false, isFilterable: true, isFreeFilter: true, weights: { '0-2': 1, '3-6': 1, '7-12': 1, '13+': 1 }, normalizer: { type: 'bool' } }
function hotel(): HotelDetail {
  const score = { score: 95, coverage: 1, cappedBy: [] }
  return { id: 'hotel', slug: 'hotel-test', name: 'Hotel </script><script>alert(1)</script>', isDemo: false, address: 'Ulica 1', propertyType: 'hotel', stars: 4, city: 'Test', region: { slug: 'test', name: 'Test' }, lat: 49, lng: 19, priceFrom: 120, highlights: [], warning: null, petsAllowed: null, vouchers: null, scores: { '0-2': score, '3-6': score, '7-12': score, '13+': score }, rating: 4.5, reviewCount: 2, freeValues: { pool: true }, premiumValues: { secret: 'PREMIUM_SECRET' }, photos: [], lastVerifiedAt: null, shortDescription: null, categoryScores: {} as HotelDetail['categoryScores'], reviews: [], categories: [{ key: 'water', lockedCount: 1, parameters: [
    { key: 'pool', label: 'Bazén', value: false, detail: null, verification: 'hotel_claimed', verifiedAt: null, reportsCount: 0, attribute: attr },
    { key: 'premium', label: 'Premium', value: 'PREMIUM_SECRET', detail: null, verification: 'verified', verifiedAt: null, reportsCount: 0, attribute: { ...attr, key: 'premium', isPremium: true } },
    { key: 'unknown', label: 'Unknown', value: null, detail: null, verification: 'unknown', verifiedAt: null, reportsCount: 0, attribute: attr },
  ] }] }
}

describe('structured data boundary', () => {
  it('uses review stars, not the index; preserves negative known amenities and excludes Premium', () => {
    const data = hotelJsonLd(hotel())!
    expect(data.aggregateRating).toMatchObject({ ratingValue: 4.5, reviewCount: 2, bestRating: 5 })
    expect(data.amenityFeature).toEqual([{ '@type': 'LocationFeatureSpecification', name: 'Bazén', value: false }])
    expect(JSON.stringify(data)).not.toContain('PREMIUM_SECRET')
  })
  it('omits unknown prices, coordinates and absent reviews instead of inventing them', () => {
    const data = hotelJsonLd({ ...hotel(), rating: null, reviewCount: 0, priceFrom: null, lat: null })!
    expect(data).not.toHaveProperty('aggregateRating')
    expect(data).not.toHaveProperty('priceRange')
    expect(data).not.toHaveProperty('geo')
  })
  it('does not promote demo hotels', () => {
    expect(hotelJsonLd({ ...hotel(), isDemo: true })).toBeNull()
    expect(itemListJsonLd([{ ...hotel(), isDemo: true }, hotel()])).toMatchObject({ numberOfItems: 1 })
  })
  it('escapes script terminators, ampersands and Unicode line separators without corrupting JSON', () => {
    const data = { text: '</script><img src=x onerror=alert(1)>&\u2028\u2029' }
    expect(serializeJsonLd(data)).not.toContain('<')
    expect(JSON.parse(serializeJsonLd(data))).toEqual(data)
    const html = renderToStaticMarkup(createElement(JsonLd, { data }))
    expect(html.match(/<script/g)).toHaveLength(1)
    expect(html.match(/<\/script>/g)).toHaveLength(1)
  })
  it('FAQ graph contains exactly the visible text', () => {
    const faq = [{ question: 'Otázka?', answer: 'Presná odpoveď.' }]
    expect(faqJsonLd(faq)).toMatchObject({ mainEntity: [{ name: 'Otázka?', acceptedAnswer: { text: 'Presná odpoveď.' } }] })
  })
})

describe('editorial content and discovery', () => {
  it('rejects unexpected paths, incomplete FAQs, oversized text and empty FAQs', () => {
    const valid = { path: '/region/liptov/s-babatkom', intro: 'Dostatočne dlhý text úvodu.', faq: [{ question: 'Otázka?', answer: 'Dostatočne dlhá odpoveď.' }] }
    expect(landingContentSchema.safeParse(valid).success).toBe(true)
    for (const patch of [{ path: '/admin' }, { path: '//evil.test' }, { path: '/region/x/fake' }, { faq: [] }, { intro: 'x'.repeat(3001) }, { faq: [{ question: 'Otázka?', answer: '' }] }]) {
      expect(landingContentSchema.safeParse({ ...valid, ...patch }).success).toBe(false)
    }
  })
  it('makes age intros region-specific and never invents Czech URLs', () => {
    const region = { id: '1', slug: 'liptov', name: 'Liptov', intro: null, bounds: null }
    expect(defaultRegionContent(region, '0-2').intro).not.toBe(defaultRegionContent({ ...region, name: 'Tatry' }, '0-2').intro)
    expect(Object.keys(languageAlternates('/hotel/test'))).toEqual(['sk-SK'])
    expect(pageMetadata('/hotel/test', 'Test', 'Popis', false).robots).toEqual({ index: false, follow: true })
  })
  it('escapes XML and produces absolute discovery URLs', () => {
    expect(sitemapXml(['/x?a=1&b=2'])).toContain('&amp;b=2')
    expect(sitemapIndex(['hotels-0.xml'])).toContain('/sitemaps/hotels-0.xml</loc>')
  })
  it('reads past the API cap and fails closed if a later page fails', async () => {
    const all = Array.from({ length: 1001 }, (_, id) => ({ id }))
    const query = vi.fn(async (from: number, to: number) => ({ data: all.slice(from, to + 1), error: null }))
    expect(await readAll('test', query)).toHaveLength(1001)
    expect(query.mock.calls).toEqual([[0, 499], [500, 999], [1000, 1499]])
    await expect(readAll('test', async (from, to) => ({ data: from ? null : all.slice(from, to + 1), error: from ? { message: 'offline' } : null }))).rejects.toThrow('offline')
  })
})
