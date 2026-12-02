import { sk } from '@/copy/sk'
import { absoluteUrl } from '@/lib/seo/metadata'
import { STATIC_PATHS, sitemapPaths } from '@/lib/seo/sitemaps'

export const revalidate = 3600
export async function GET() {
  const { landings } = await sitemapPaths()
  const links = [...STATIC_PATHS, ...landings].map((path) => `- [${path === '/' ? sk.brand.name : path}](${absoluteUrl(path)})`).join('\n')
  return new Response(`${sk.seo.llms}${links}\n\n- [Sitemap](${absoluteUrl('/sitemap.xml')})\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } })
}
