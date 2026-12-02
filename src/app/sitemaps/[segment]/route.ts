import * as z from 'zod'
import { sitemapPaths, sitemapXml, SITEMAP_PAGE_SIZE, STATIC_PATHS, xmlResponse } from '@/lib/seo/sitemaps'

export const revalidate = 3600
const segmentSchema = z.string().max(40).regex(/^(static|landings|hotels-(0|[1-9][0-9]{0,5}))\.xml$/)
export async function GET(_request: Request, { params }: RouteContext<'/sitemaps/[segment]'>) {
  const parsed = segmentSchema.safeParse((await params).segment)
  if (!parsed.success) return new Response(null, { status: 404 })
  const segment = parsed.data
  if (segment === 'static.xml') return xmlResponse(sitemapXml(STATIC_PATHS))
  const paths = await sitemapPaths()
  if (segment === 'landings.xml') return xmlResponse(sitemapXml(paths.landings))
  const page = Number(segment.slice(7, -4))
  const chunk = paths.hotels.slice(page * SITEMAP_PAGE_SIZE, (page + 1) * SITEMAP_PAGE_SIZE)
  if (!chunk.length) return new Response(null, { status: 404 })
  return xmlResponse(sitemapXml(chunk))
}
