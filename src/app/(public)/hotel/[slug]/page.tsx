import { pageMetadata } from '@/lib/seo/metadata'
import { hotelJsonLd, breadcrumbJsonLd } from '@/lib/seo/jsonld'
import { JsonLd } from '@/components/seo/JsonLd'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { sk } from '@/copy/sk'
import { CatalogUnavailableError, getHotel, listHotels, type HotelSummary } from '@/lib/catalog/queries'
import { hotelScene, toScoresView } from '@/lib/catalog/view'
import { whoFor } from '@/lib/catalog/who'
import { AGE_BANDS } from '@/lib/domain/types'
import { formatDate, formatEur, placeText } from '@/lib/format/sk'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import { CategoriesSection } from '@/components/detail/CategoriesSection'
import { DetailHero } from '@/components/detail/DetailHero'
import { PriceCalculator } from '@/components/detail/PriceCalculator'
import { ReviewsSection } from '@/components/detail/ReviewsSection'
import { Zarubna } from '@/components/score/Zarubna'
import { Icon } from '@/components/ui/Icon'
import { HotelThumb } from '@/components/media/HotelThumb'
import { HotelBeacon } from '@/components/viewer/HotelBeacon'

export const revalidate = 3600

export async function generateStaticParams() {
  try {
    return (await listHotels()).map((h) => ({ slug: h.slug }))
  } catch (err) {
    if (err instanceof CatalogUnavailableError) return []
    throw err
  }
}

async function load(slug: string) {
  try {
    return await getHotel(slug)
  } catch (err) {
    if (err instanceof CatalogUnavailableError) return null
    throw err
  }
}

export async function generateMetadata({ params }: PageProps<'/hotel/[slug]'>): Promise<Metadata> {
  const hotel = await load((await params).slug)
  if (!hotel) return {}
  const metadata = pageMetadata(`/hotel/${hotel.slug}`, `${hotel.name}, ${hotel.city}`, hotel.shortDescription ?? sk.meta.description, !hotel.isDemo)
  const image = `/hotel/${hotel.slug}/opengraph-image`
  return { ...metadata, openGraph: { ...metadata.openGraph, images: [{ url: image, width: 1200, height: 630, alt: hotel.name }] }, twitter: { ...metadata.twitter, images: [image] } }
}

function meanScore(h: HotelSummary): number {
  const v = AGE_BANDS.map((b) => h.scores[b].score)
  return v.some((x) => x === null) ? -1 : (v as number[]).reduce((a, b) => a + b, 0) / v.length
}

export default async function HotelPage({ params }: PageProps<'/hotel/[slug]'>) {
  const { slug } = await params
  const hotel = await load(slug)
  if (!hotel) notFound()

  const all = await listHotels()
  const similar = all
    .filter((h) => h.slug !== hotel.slug)
    .sort((a, b) => Number(b.region.slug === hotel.region.slug) - Number(a.region.slug === hotel.region.slug) || meanScore(b) - meanScore(a))
    .slice(0, 3)
  const who = whoFor(hotel)
  const scores = toScoresView(hotel.scores)
  const parameterCount = hotel.categories.reduce((n, c) => n + c.parameters.length + c.lockedCount, 0)
  const surroundings = hotel.categories.find((c) => c.key === 'surroundings')?.parameters ?? []
  const nearby = ['er_distance_min', 'pharmacy_distance_m', 'pediatrician_min', 'grocery_distance_m']
    .map((key) => surroundings.find((p) => p.key === key))
    .filter((p): p is NonNullable<typeof p> => !!p && p.value !== null)
  const accessRows = (hotel.categories.find((c) => c.key === 'access')?.parameters ?? []).filter(
    (p) => p.key === 'train_station_min' && p.value !== null,
  )
  const tags = [
    hotel.vouchers ? 'Rekreačný poukaz' : null,
    hotel.freeValues.family_room === true ? 'Rodinné izby' : null,
    hotel.petsAllowed ? 'So psom' : null,
    hotel.freeValues.kids_pool === true ? 'Detský bazén' : null,
  ].filter((t): t is string => t !== null)
  const returnTo = `/hotel/${hotel.slug}`
  const goHref = `/go/${hotel.slug}?p=booking`
  const priceText = hotel.priceFrom !== null ? `${sk.card.from} ${formatEur(hotel.priceFrom)}` : null

  return (
    <div className="det-wrap">
      <JsonLd data={hotelJsonLd(hotel)} />
      <JsonLd data={breadcrumbJsonLd([{ name: sk.region.home, path: '/' }, { name: hotel.region.name, path: `/region/${hotel.region.slug}` }, { name: hotel.name, path: `/hotel/${hotel.slug}` }])} />
      <HotelBeacon slugs={[hotel.slug]} event="view" />
      <Suspense>
        <DetailHero slug={hotel.slug} name={hotel.name} main={hotelScene(hotel)} place={hotel.city} photos={hotel.photos} />
      </Suspense>

      <div className="det-content">
        <div className="det-main">
          <section className="det-sec" style={{ gap: 12 }}>
            <p className="mx-eyebrow">
              {hotel.city} · {hotel.region.name}
            </p>
            <h1 className="mx-h1">{hotel.name}</h1>
            <p className="mx-small">
              {placeText(hotel.city, hotel.stars, hotel.propertyType).split(' · ')[1]}
              {hotel.rating !== null ? ` · ${sk.detail.parentsRating(hotel.rating.toLocaleString('sk-SK', { minimumFractionDigits: 1 }))}` : ''}
              {priceText ? ` · ${priceText} ${sk.detail.perNight}` : ''}
            </p>
            {tags.length ? (
              <div className="det-tags">
                {tags.map((t) => (
                  <span key={t} className="det-tag">
                    {t}
                  </span>
                ))}
              </div>
            ) : null}
            <div className="det-indexgrid mt-2">
              <div className="mx-card" style={{ gap: 14 }}>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="mx-h3">{sk.detail.index}</h2>
                  <Link className="mx-link" href="/metodika" style={{ fontSize: 14 }}>
                    {sk.detail.howWeScore}
                  </Link>
                </div>
                <Zarubna scores={scores} label={hotel.name} />
                {hotel.warning ? (
                  <p className="mx-warn">
                    <Icon name="pozor" size={18} />
                    <span>{hotel.warning}</span>
                  </p>
                ) : null}
              </div>
              <div className="flex flex-col gap-3 desktop:gap-4">
                <h2 className="mx-h2 desktop:sr-only">{sk.detail.whoTitle}</h2>
                <div className="det-who det-who-yes">
                  <h3 className="mx-h3">{sk.detail.whoYes}</h3>
                  <ul>
                    {who.yes.map((t) => (
                      <li key={t}>
                        <Icon name="check" size={18} />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="det-who det-who-no">
                  <h3 className="mx-h3">{sk.detail.whoNo}</h3>
                  <ul>
                    {who.no.map((t) => (
                      <li key={t}>
                        <Icon name="pozor" size={18} />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <section className="det-sec" aria-labelledby="hotel-facts">
            <h2 id="hotel-facts" className="mx-h2">{sk.seo.facts}</h2>
            <p className="mx-small">{sk.seo.factsLead}</p>
            <ul className="flex flex-col gap-3">{hotel.categories.flatMap((c) => c.parameters).filter((p) => !p.attribute.isPremium && p.value !== null).slice(0, 8).map((p) => (
              <li key={p.key} className="mx-body">
                {p.label}: {formatAttributeValue(p.attribute, p.value, p.detail)}. {sk.verification[p.verification]} · {p.verifiedAt ? sk.seo.dated(formatDate(p.verifiedAt)) : sk.seo.undated}.
              </li>
            ))}</ul>
          </section>

          <Suspense>
            <CategoriesSection
              slug={hotel.slug}
              categories={hotel.categories}
              scores={hotel.categoryScores}
              parameterCount={parameterCount}
              returnTo={returnTo}
            />
          </Suspense>

          <Suspense>
            <PriceCalculator slug={hotel.slug} returnTo={returnTo} hasHalfBoard={hotel.propertyType === 'hotel' || hotel.propertyType === 'rezort'} />
          </Suspense>

          <ReviewsSection reviews={hotel.reviews} rating={hotel.rating} slug={hotel.slug} />

          {nearby.length || accessRows.length ? (
            <section className="det-sec" aria-labelledby="det-around">
              <h2 id="det-around" className="mx-h2">
                {sk.detail.surroundings}
              </h2>
              <ul className="det-rows">
                {[...nearby, ...accessRows].map((p) => (
                  <li key={p.key}>
                    <span>{p.label}</span>
                    <span>{formatAttributeValue(p.attribute, p.value, p.detail)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {similar.length ? (
            <section className="det-sec" aria-labelledby="det-similar" style={{ gap: 12 }}>
              <h2 id="det-similar" className="mx-h2">
                {sk.detail.similarTitle}
              </h2>
              {similar.map((h) => (
                <Link key={h.slug} className="det-sim" href={`/hotel/${h.slug}`}>
                  <span className="det-sim-ph">
                    <HotelThumb hotel={h} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b>{h.name}</b>
                    <span className="mx-small block">
                      {h.city}
                      {h.priceFrom !== null ? ` · od ${formatEur(h.priceFrom)}` : ''}
                    </span>
                    <span className="det-sc">
                      {AGE_BANDS.map((b) => (
                        <span key={b} className={`mh-band-${sk.ageBands[b].token}`}>
                          <i />
                          {sk.ageBands[b].label} · {h.scores[b].score ?? '–'}
                        </span>
                      ))}
                    </span>
                  </span>
                </Link>
              ))}
            </section>
          ) : null}

          <section className="det-sec" style={{ gap: 4 }}>
            <Link className="mx-link w-fit" href="/pre-hotely">
              {sk.detail.claim}
            </Link>
            <Link className="mx-link w-fit" href={`/kontakt?hotel=${hotel.slug}`}>
              {sk.detail.report}
            </Link>
            <p className="det-hint mt-2">
              {sk.detail.disclosure(hotel.lastVerifiedAt ? formatDate(hotel.lastVerifiedAt) : null)} {hotel.isDemo ? sk.detail.demoNote : null}
            </p>
          </section>
        </div>

        <aside className="det-panel" aria-label="Rezervácia">
          {priceText ? (
            <div className="det-panel-price">
              <b>{priceText}</b> <span>{sk.detail.perNight}</span>
            </div>
          ) : null}
          <p className="mx-small">{sk.detail.anyDate}</p>
          <a className="mh-btn mh-btn-booking no-underline" href={goHref} rel="sponsored nofollow">
            {sk.detail.availabilityLong}
            <Icon name="externy" size={20} />
          </a>
          <p className="det-hint">{sk.detail.commission}</p>
          <div className="h-px bg-line" />
          <p className="det-k">{sk.zarubna.title}</p>
          <ul className="det-mine">
            {AGE_BANDS.map((b) => (
              <li key={b} className={`mh-band-${sk.ageBands[b].token}`}>
                <i />
                {sk.ageBands[b].label} · {sk.ageBands[b].name}
                <b>{hotel.scores[b].score ?? '–'}</b>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div className="det-bookbar mh-glass mh-glass-strong">
        <div className="min-w-0 flex-1">
          {priceText ? (
            <b>
              {priceText} <span>{sk.detail.perNight}</span>
            </b>
          ) : null}
          <span>{sk.detail.anyDate}</span>
        </div>
        <a className="mh-btn mh-btn-booking no-underline" href={goHref} rel="sponsored nofollow" style={{ padding: '0 16px' }}>
          {sk.detail.availability}
          <Icon name="externy" size={20} />
        </a>
      </div>
    </div>
  )
}
