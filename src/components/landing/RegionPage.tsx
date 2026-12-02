import { landingContent, defaultRegionContent, regionPath } from '@/lib/seo/content'
import { JsonLd } from '@/components/seo/JsonLd'
import { LandingFaq } from '@/components/seo/LandingFaq'
import { breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo/jsonld'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { BAND_SLUGS, median } from '@/lib/catalog/bands'
import type { CollectionView, HotelSummary, RegionSummary } from '@/lib/catalog/queries'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { hotelCount } from '@/lib/format/sk'
import { familyScore } from '@/lib/search/filter'
import { searchToQuery } from '@/lib/search/params'
import { Scene } from '@/components/media/Scene'
import { Zarubna } from '@/components/score/Zarubna'
import { ButtonLink } from '@/components/ui/Button'
import { RankedHotelRow } from './RankedHotelRow'

export async function RegionPage({
  region,
  band,
  hotels,
  allHotels,
  otherRegions,
  collections,
}: {
  region: RegionSummary
  band: AgeBand | null
  hotels: HotelSummary[]
  allHotels: HotelSummary[]
  otherRegions: RegionSummary[]
  collections: CollectionView[]
}) {
  const path = regionPath(region, band)
  const content = await landingContent(path, defaultRegionContent(region, band))
  const rankBands = band ? [band] : AGE_BANDS
  const ranked = [...hotels].sort((a, b) => (familyScore(b, rankBands) ?? -1) - (familyScore(a, rankBands) ?? -1))
  // Rank only hotels with enough data; "Málo údajov" rows get no rank.
  const ranks = ranked.reduce<(number | null)[]>((acc, h) => {
    const last = acc.filter((r): r is number => r !== null).length
    return [...acc, familyScore(h, rankBands) !== null ? last + 1 : null]
  }, [])
  const medians = Object.fromEntries(AGE_BANDS.map((b) => [b, { score: median(hotels.map((h) => h.scores[b].score)) }]))
  const national = Object.fromEntries(AGE_BANDS.map((b) => [b, median(allHotels.map((h) => h.scores[b].score))])) as Record<AgeBand, number | null>
  const noteBand = band ?? '3-6'
  const noteValue = medians[noteBand].score
  const title = band ? sk.region.titleSuffix[band] : ''

  return (
    <div className="lp">
      <JsonLd data={[
        breadcrumbJsonLd([{ name: sk.region.home, path: '/' }, { name: region.name, path: `/region/${region.slug}` }, ...(band ? [{ name: sk.region.ageLinks[band], path }] : [])]),
        itemListJsonLd(ranked),
      ]} />
      <section className="lp-hero">
        <div className="lp-hero-copy">
          <p className="lp-crumb">
            <Link href="/">{sk.region.home}</Link> /{' '}
            {band ? <Link href={`/region/${region.slug}`}>{region.name}</Link> : <span>{region.name}</span>}
            {band ? (
              <>
                {' '}
                / <span>{sk.region.ageLinks[band]}</span>
              </>
            ) : null}
          </p>
          <h1 className="lp-h1">
            <span className="lp-ul">
              {region.name}
              <svg viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true">
                <path className="mx-pencil" d="M4 10C60 6 140 13 196 8" />
              </svg>
            </span>
            {title}
          </h1>
          <p className="mx-body">{content.intro}</p>
          <p className="mx-small font-semibold text-ink">{sk.region.who}</p>
          <nav className="lp-ages" aria-label={sk.region.whoGroup(region.name)}>
            {AGE_BANDS.map((b) => (
              <Link
                key={b}
                className={`mh-age mh-band-${sk.ageBands[b].token}`}
                href={band === b ? `/region/${region.slug}` : `/region/${region.slug}/${BAND_SLUGS[b]}`}
                aria-current={band === b ? 'page' : undefined}
                style={band === b ? { background: 'var(--band-soft)', borderColor: 'var(--band)' } : undefined}
              >
                <span className="mh-age-mark" aria-hidden="true" />
                {sk.region.ageLinks[b]}
                <small>{sk.ageBands[b].label}</small>
              </Link>
            ))}
          </nav>
        </div>
        <figure className="m-0">
          <div className="lp-ph lp-photo">
            <Scene kind="tatry" label={sk.region.photo(region.name)} />
          </div>
        </figure>
      </section>

      <div className="lp-cols">
        <section className="lp-sec" aria-labelledby="lp-top">
          <div>
            <p className="mx-eyebrow">{band ? sk.region.listEyebrow(sk.ageBands[band].label) : sk.region.listEyebrowAll}</p>
            <h2 className="mx-h2" id="lp-top">
              {band ? sk.region.listTitle(region.name, sk.ageBands[band].forPlural) : sk.region.listTitleAll(region.name)}
            </h2>
          </div>
          {ranked.length ? (
            <div className="lp-list">
              {ranked.map((h, i) => (
                <RankedHotelRow key={h.slug} hotel={h} rank={ranks[i]} band={band} />
              ))}
            </div>
          ) : (
            <p className="mx-body">{sk.region.empty}</p>
          )}
          <ButtonLink variant="secondary" href={`/hladat${searchToQuery({ region: region.slug })}`} style={{ height: 56 }}>
            {sk.region.all(hotelCount(hotels.length), region.name)}
          </ButtonLink>
        </section>

        <aside className="lp-sec lp-aside" aria-labelledby="lp-stand">
          <div>
            <h2 className="mx-h3" id="lp-stand">
              {sk.region.standTitle(region.name)}
            </h2>
            <p className="mx-small mt-1">{sk.region.standLead(hotelCount(hotels.length))}</p>
          </div>
          <Zarubna scores={medians} active={band ? [band] : []} activeSuffix="" label={`medián regiónu ${region.name}`} />
          <p className="mx-small text-ink">
            {noteValue === null
              ? sk.region.medianLow
              : sk.region.medianNote(sk.ageBands[noteBand].forPlural, region.name, noteValue, national[noteBand])}
          </p>
        </aside>
      </div>

      <LandingFaq faq={content.faq} />
      <section className="lp-sec">
        <h2 className="mx-h3">{sk.region.more}</h2>
        <div className="lp-more">
          {collections.slice(0, 3).map((c) => (
            <Link key={c.slug} href={`/kolekcie/${c.slug}`}>
              {c.title}
            </Link>
          ))}
          <Link href="/metodika">{sk.region.methodology}</Link>
          {otherRegions.map((r) => (
            <Link key={r.slug} href={`/region/${r.slug}`}>
              {r.name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
