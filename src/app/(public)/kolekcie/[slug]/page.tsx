import { pageMetadata } from '@/lib/seo/metadata'
import { landingContent, defaultCollectionContent } from '@/lib/seo/content'
import { JsonLd } from '@/components/seo/JsonLd'
import { LandingFaq } from '@/components/seo/LandingFaq'
import { breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo/jsonld'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { sk } from '@/copy/sk'
import {
  CatalogUnavailableError,
  getAttributes,
  listCollections,
  listHotels,
  type CollectionFilter,
} from '@/lib/catalog/queries'
import { hotelScene } from '@/lib/catalog/view'
import type { AttributeDefinition } from '@/lib/domain/types'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import { hotelCount } from '@/lib/format/sk'
import { matchesCollection } from '@/lib/search/filter'
import { CollectionList } from '@/components/landing/CollectionList'
import { Scene } from '@/components/media/Scene'
import { Icon } from '@/components/ui/Icon'

export const revalidate = 3600

async function load(slug: string) {
  try {
    const [collections, hotels, attributes] = await Promise.all([listCollections(), listHotels(), getAttributes()])
    const collection = collections.find((c) => c.slug === slug)
    if (!collection) return null
    const content = await landingContent(`/kolekcie/${slug}`, defaultCollectionContent(collection))
    return { collection, collections, attributes, content, hotels: hotels.filter((h) => matchesCollection(h, collection.filter)) }
  } catch (err) {
    if (err instanceof CatalogUnavailableError) return null
    throw err
  }
}

export async function generateStaticParams() {
  try {
    return (await listCollections()).map((c) => ({ slug: c.slug }))
  } catch (err) {
    if (err instanceof CatalogUnavailableError) return []
    throw err
  }
}

export async function generateMetadata({ params }: PageProps<'/kolekcie/[slug]'>): Promise<Metadata> {
  const data = await load((await params).slug)
  if (!data) return {}
  return pageMetadata(`/kolekcie/${data.collection.slug}`, data.collection.title, data.content.intro, data.hotels.some((h) => !h.isDemo))
}

/** Criteria text generated from the actual filter, so it never overstates. */
function criteria(filter: CollectionFilter, attributes: AttributeDefinition[]): string[] {
  const byKey = new Map(attributes.map((a) => [a.key, a]))
  const out: string[] = []
  for (const key of filter.attributes ?? []) {
    const a = byKey.get(key)
    if (a) out.push(sk.collection.criterionAttribute(a.label))
  }
  for (const [key, max] of Object.entries(filter.max ?? {})) {
    const a = byKey.get(key)
    if (a) out.push(sk.collection.criterionMax(a.label, formatAttributeValue(a, max, null)))
  }
  if (filter.pets) out.push(sk.collection.criterionPets)
  if (filter.vouchers) out.push(sk.collection.criterionVouchers)
  out.push(sk.collection.criterionRanking)
  return out
}

export default async function CollectionPage({ params }: PageProps<'/kolekcie/[slug]'>) {
  const data = await load((await params).slug)
  if (!data) notFound()
  const { collection, hotels, attributes, collections, content } = data
  const top = hotels[0]

  return (
    <div className="lp">
      <JsonLd data={[breadcrumbJsonLd([{ name: sk.region.home, path: '/' }, { name: collection.title, path: `/kolekcie/${collection.slug}` }]), itemListJsonLd(hotels)]} />
      <section className="lp-hero">
        <div className="lp-hero-copy">
          <p className="mx-eyebrow">{sk.collection.eyebrow(hotelCount(hotels.length))}</p>
          <h1 className="lp-h1">{collection.title}</h1>
          <p className="mx-body">{content.intro}</p>
        </div>
        <figure className="m-0">
          <div className="lp-ph lp-photo">
            <Scene kind={top ? hotelScene(top) : 'bazen'} label={`Fotka: ${collection.title}`} />
          </div>
        </figure>
      </section>

      <div className="lp-cols">
        <CollectionList hotels={hotels} initialBand={collection.filter.band ?? null} />
        <aside className="lp-sec lp-aside" aria-labelledby="col-criteria">
          <h2 className="mx-h3" id="col-criteria">
            {sk.collection.criteriaTitle}
          </h2>
          <ul className="flex flex-col gap-3">
            {criteria(collection.filter, attributes).map((c) => (
              <li key={c} className="flex items-start gap-2.5 text-[15px] leading-[21px] text-ink">
                <Icon name="check" size={18} className="mt-0.5 text-smrek" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <LandingFaq faq={content.faq} />
      <section className="lp-sec">
        <h2 className="mx-h3">{sk.collection.other}</h2>
        <div className="lp-more">
          {collections
            .filter((c) => c.slug !== collection.slug)
            .map((c) => (
              <Link key={c.slug} href={`/kolekcie/${c.slug}`}>
                {c.title}
              </Link>
            ))}
        </div>
      </section>
    </div>
  )
}
