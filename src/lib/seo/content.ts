import 'server-only'
import { cache } from 'react'
import { sk } from '@/copy/sk'
import { BAND_SLUGS } from '@/lib/catalog/bands'
import { CatalogUnavailableError, listCollections, listRegions, type RegionSummary, type CollectionView } from '@/lib/catalog/queries'
import type { AgeBand } from '@/lib/domain/types'
import { createPublicClient } from '@/lib/supabase/public'
import { captureError } from '@/lib/sentry/capture-error'
import { landingContentSchema, type LandingContent } from './content-schema'

export function regionPath(region: RegionSummary, band: AgeBand | null): string {
  return `/region/${region.slug}${band ? `/${BAND_SLUGS[band]}` : ''}`
}
export function defaultRegionContent(region: RegionSummary, band: AgeBand | null): LandingContent {
  const title = `${region.name}${band ? sk.region.titleSuffix[band] : ''}`
  return {
    intro: band ? sk.seo.ageIntro(region.name, sk.region.ageIntro[band]) : region.intro || sk.seo.regionIntro(region.name),
    faq: [
      { question: sk.seo.selectionQuestion(title), answer: band ? sk.region.ageIntro[band] + ' ' + sk.seo.regionAnswer : sk.seo.regionAnswer },
      { question: sk.seo.scoreQuestion, answer: sk.seo.scoreAnswer },
      { question: sk.seo.bookingQuestion, answer: sk.seo.bookingAnswer },
    ],
  }
}
export function defaultCollectionContent(collection: CollectionView): LandingContent {
  return { intro: collection.intro || sk.seo.collectionIntro(collection.title), faq: [
    { question: sk.seo.selectionQuestion(collection.title), answer: sk.seo.collectionAnswer },
    { question: sk.seo.scoreQuestion, answer: sk.seo.scoreAnswer },
    { question: sk.seo.bookingQuestion, answer: sk.seo.bookingAnswer },
  ] }
}

const loadContent = cache(async (path: string) => {
  const db = createPublicClient()
  if (!db) throw new CatalogUnavailableError()
  const { data, error } = await db.from('landing_content').select('path, intro, faq').eq('path', path).maybeSingle()
  // A preview may precede the additive migration. Keep public defaults
  // available; editor writes still require the migration. Other errors fail.
  if (error?.code === 'PGRST205' || error?.code === '42P01') return null
  if (error) {
    await captureError(new Error(error.message), 'seo-content')
    throw new CatalogUnavailableError(error.message)
  }
  if (!data) return null
  const parsed = landingContentSchema.safeParse(data)
  return parsed.success ? parsed.data : null
})

export async function landingContent(path: string, fallback: LandingContent): Promise<LandingContent> {
  return await loadContent(path) ?? fallback
}

export async function landingTargets() {
  const [regions, collections] = await Promise.all([listRegions(), listCollections()])
  return [
    ...regions.flatMap((r) => ([null, ...Object.keys(BAND_SLUGS)] as (AgeBand | null)[]).map((b) => ({ path: regionPath(r, b), title: `${r.name}${b ? sk.region.titleSuffix[b] : ''}`, fallback: defaultRegionContent(r, b) }))),
    ...collections.map((c) => ({ path: `/kolekcie/${c.slug}`, title: c.title, fallback: defaultCollectionContent(c) })),
  ]
}
