import 'server-only'
import { cache } from 'react'
import { BAND_SLUGS } from '@/lib/catalog/bands'
import { listHotels, listRegions, listCollections } from '@/lib/catalog/queries'
import { matchesCollection } from '@/lib/search/filter'
import { absoluteUrl } from './metadata'

export const STATIC_PATHS = ['/', '/metodika', '/premium', '/pre-hotely']
export const SITEMAP_PAGE_SIZE = 5000

export const sitemapPaths = cache(async () => {
  const [allHotels, regions, collections] = await Promise.all([listHotels(), listRegions(), listCollections()])
  const hotels = allHotels.filter((h) => h.isDemo === false)
  return {
    hotels: hotels.map((h) => `/hotel/${h.slug}`),
    landings: [
      ...regions.filter((r) => hotels.some((h) => h.region.slug === r.slug)).flatMap((r) => [`/region/${r.slug}`, ...Object.values(BAND_SLUGS).map((b) => `/region/${r.slug}/${b}`)]),
      ...collections.filter((c) => hotels.some((h) => matchesCollection(h, c.filter))).map((c) => `/kolekcie/${c.slug}`),
    ],
  }
})

export function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}
export function sitemapIndex(segments: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${segments.map((s) => `<sitemap><loc>${escapeXml(absoluteUrl(`/sitemaps/${s}`))}</loc></sitemap>`).join('')}</sitemapindex>`
}
export function sitemapXml(paths: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${escapeXml(absoluteUrl(p))}</loc></url>`).join('')}</urlset>`
}
export function xmlResponse(xml: string): Response {
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Robots-Tag': 'noindex' } })
}
