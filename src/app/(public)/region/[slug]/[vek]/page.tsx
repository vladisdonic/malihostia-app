import { pageMetadata } from '@/lib/seo/metadata'
import { landingContent, defaultRegionContent, regionPath } from '@/lib/seo/content'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { sk } from '@/copy/sk'
import { BAND_SLUGS, bandFromSlug } from '@/lib/catalog/bands'
import { RegionPage } from '@/components/landing/RegionPage'
import { loadRegion, regionSlugs } from '../data'

export const revalidate = 3600

export async function generateStaticParams() {
  const slugs = await regionSlugs()
  return slugs.flatMap((slug) => Object.values(BAND_SLUGS).map((vek) => ({ slug, vek })))
}

export async function generateMetadata({ params }: PageProps<'/region/[slug]/[vek]'>): Promise<Metadata> {
  const { slug, vek } = await params
  const band = bandFromSlug(vek)
  const data = await loadRegion(slug)
  if (!data || !band) return {}
  const path = regionPath(data.region, band)
  const content = await landingContent(path, defaultRegionContent(data.region, band))
  return pageMetadata(path, `${data.region.name}${sk.region.titleSuffix[band]}: hotely pre rodiny`, content.intro, data.hotels.some((h) => !h.isDemo))
}

export default async function RegionAgeRoute({ params }: PageProps<'/region/[slug]/[vek]'>) {
  const { slug, vek } = await params
  const band = bandFromSlug(vek)
  if (!band) notFound()
  const data = await loadRegion(slug)
  if (!data) notFound()
  return <RegionPage {...data} band={band} />
}
