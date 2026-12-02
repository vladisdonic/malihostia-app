import { sk } from '@/copy/sk'
import { pageMetadata } from '@/lib/seo/metadata'
import { landingContent, defaultRegionContent, regionPath } from '@/lib/seo/content'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { RegionPage } from '@/components/landing/RegionPage'
import { loadRegion, regionSlugs } from './data'

export const revalidate = 3600

export async function generateStaticParams() {
  return (await regionSlugs()).map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: PageProps<'/region/[slug]'>): Promise<Metadata> {
  const data = await loadRegion((await params).slug)
  if (!data) return {}
  const path = regionPath(data.region, null)
  const content = await landingContent(path, defaultRegionContent(data.region, null))
  return pageMetadata(path, sk.seo.regionTitle(data.region.name), content.intro, data.hotels.some((h) => !h.isDemo))
}

export default async function RegionRoute({ params }: PageProps<'/region/[slug]'>) {
  const data = await loadRegion((await params).slug)
  if (!data) notFound()
  return <RegionPage {...data} band={null} />
}
