import { sitemapPaths, sitemapIndex, SITEMAP_PAGE_SIZE, xmlResponse } from '@/lib/seo/sitemaps'

export const revalidate = 3600
export async function GET() {
  const paths = await sitemapPaths()
  const segments = ['static.xml', 'landings.xml', ...Array.from({ length: Math.ceil(paths.hotels.length / SITEMAP_PAGE_SIZE) }, (_, i) => `hotels-${i}.xml`)]
  return xmlResponse(sitemapIndex(segments))
}
