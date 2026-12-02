import type { MetadataRoute } from 'next'
import { publicEnv } from '@/lib/env'
import { siteIndexable } from '@/lib/seo/indexable'
import { absoluteUrl } from '@/lib/seo/metadata'

// Only production on the real domain may be indexed; previews, local builds
// and the *.vercel.app test alias (demo data) are closed to crawlers.
export default function robots(): MetadataRoute.Robots {
  if (!siteIndexable()) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/ucet', '/hotelier', '/admin', '/dev', '/api/', '/auth/', '/go/', '/z/'] },
    sitemap: absoluteUrl('/sitemap.xml'),
    host: publicEnv.NEXT_PUBLIC_SITE_URL,
  }
}
