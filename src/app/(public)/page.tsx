import { pageMetadata } from '@/lib/seo/metadata'
import { siteJsonLd } from '@/lib/seo/jsonld'
import { JsonLd } from '@/components/seo/JsonLd'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import {
  CatalogUnavailableError,
  listCollections,
  listHotels,
  listRecentQuotes,
  listRegions,
  type HotelSummary,
} from '@/lib/catalog/queries'
import { hotelScene, mapPosition, toScoresView } from '@/lib/catalog/view'
import { matchesCollection } from '@/lib/search/filter'
import { AGE_BANDS, CATEGORY_KEYS, type AgeBand } from '@/lib/domain/types'
import { hotelCount, kidsText } from '@/lib/format/sk'
import { BandProvider } from '@/components/home/BandContext'
import { BandTiles } from '@/components/home/BandTiles'
import { CollectionsRail } from '@/components/home/CollectionsRail'
import { FamilyFavs } from '@/components/home/FamilyFavs'
import { RegionMap } from '@/components/home/RegionMap'
import type { BestPick, MapRegion } from '@/components/home/types'
import { VerificationDot } from '@/components/hotel/ParameterRow'
import { Scene } from '@/components/media/Scene'
import { Zarubna } from '@/components/score/Zarubna'
import { ZarubnaBadge } from '@/components/score/ZarubnaBadge'
import { SearchCapsule } from '@/components/search/SearchCapsule'
import { ButtonLink } from '@/components/ui/Button'
import { CATEGORY_ICONS, Icon } from '@/components/ui/Icon'

export const metadata = { ...pageMetadata('/', sk.meta.title, sk.meta.description), title: { absolute: sk.meta.title } }

export const revalidate = 3600

function bestFor(hotels: HotelSummary[], band: AgeBand): BestPick | undefined {
  const scored = hotels.filter((h) => h.scores[band].score !== null)
  if (!scored.length) return undefined
  const h = scored.reduce((a, b) => (b.scores[band].score! > a.scores[band].score! ? b : a))
  return { slug: h.slug, name: h.name, score: h.scores[band].score!, scores: toScoresView(h.scores) }
}

function meanScore(h: HotelSummary): number {
  const values = AGE_BANDS.map((b) => h.scores[b].score)
  if (values.some((v) => v === null)) return -1
  return (values as number[]).reduce((a, b) => a + b, 0) / values.length
}

const QUOTE_MARK = (
  <svg className="home-q-mark" viewBox="0 0 40 30" aria-hidden="true" focusable="false">
    <path d="M16 3C8 5 3 11 3 19.5a6.5 6.5 0 1 0 7-6.5c.4-3.6 2.6-6.1 6.6-7.6ZM36 3c-8 2-13 8-13 16.5a6.5 6.5 0 1 0 7-6.5c.4-3.6 2.6-6.1 6.6-7.6Z" />
  </svg>
)

export default async function HomePage() {
  let data
  try {
    const [hotels, regions, collections, quotes] = await Promise.all([
      listHotels(),
      listRegions(),
      listCollections(),
      listRecentQuotes(3),
    ])
    data = { hotels, regions, collections, quotes }
  } catch (err) {
    if (!(err instanceof CatalogUnavailableError)) throw err
    data = null
  }

  const hotels = data?.hotels ?? []
  const best = Object.fromEntries(AGE_BANDS.map((b) => [b, bestFor(hotels, b)])) as Partial<Record<AgeBand, BestPick>>
  const sample = best['0-2'] ? hotels.find((h) => h.slug === best['0-2']!.slug) : undefined

  const mapRegions: MapRegion[] = (data?.regions ?? []).map((r) => {
    const inRegion = hotels.filter((h) => h.region.slug === r.slug)
    const b = r.bounds
    const pos = b ? mapPosition((b.north + b.south) / 2, (b.east + b.west) / 2) : { left: 50, top: 50 }
    return {
      slug: r.slug,
      name: r.name,
      count: inRegion.length,
      ...pos,
      best: Object.fromEntries(AGE_BANDS.map((band) => [band, bestFor(inRegion, band)])),
    }
  })

  const collections = (data?.collections ?? []).map((c) => {
    const members = hotels.filter((h) => matchesCollection(h, c.filter))
    const top = [...members].sort((a, b) => meanScore(b) - meanScore(a))[0]
    return { ...c, count: members.length, top, scene: top ? hotelScene(top) : ('tatry' as const) }
  })

  return (
    <BandProvider initial="0-2">
      <JsonLd data={siteJsonLd()} />
      <div className="home-top">
        <section className="home-hero">
          <p className="mx-eyebrow">Detský index pre každý vek</p>
          <h1 className="mx-display">
            Hotely, kde sú deti{' '}
            <span className="whitespace-nowrap">
            <span className="mx-under">
              vítané
              <svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true">
                <path className="mx-pencil" pathLength={1} d="M3 12.5C38 8.5 84 14.8 128 10.2S182 8.6 197 11.4" />
                <path pathLength={1} d="M22 16.4C70 13.2 118 17.4 186 13.6" />
              </svg>
            </span>
            ,
            </span>{' '}
            nie len tolerované.
          </h1>
          <p className="mx-body">
            Každý hotel na Slovensku hodnotíme zvlášť pre bábätko, škôlkara, školáka aj tínedžera.
            <span className="hidden desktop:inline"> Aby ste dopredu vedeli, či sa bude páčiť práve vašim deťom.</span>
          </p>
        </section>

        <div className="home-stage">
          <div className="home-ph home-ph-b mx-rise">
            <Scene kind="tatry" label="Fotka: ranné Tatry z balkóna hotela" />
          </div>
          <div className="home-ph home-ph-c mx-rise">
            <Scene kind="izba" label="Fotka: rodinná izba s postieľkou pri okne" />
          </div>
          <div className="home-ph home-ph-a mx-rise">
            <Scene kind="bazen" label="Fotka: hotelový bazén s deťmi v pohybe" />
            {sample ? <ZarubnaBadge scores={toScoresView(sample.scores)} band="0-2" /> : null}
          </div>
          <div className="home-hero-note" aria-hidden="true">
            <svg width="54" height="46" viewBox="0 0 54 46" className="overflow-visible">
              <path d="M50 42C38 38 24 30 14 10M14 10l-3 11M14 10l10 5" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="mx-hand mt-3.5">skóre pre vaše bábätko</span>
          </div>
          <SearchCapsule
            className="home-search"
            regions={(data?.regions ?? []).map((r) => ({ slug: r.slug, name: r.name }))}
            initial={{ region: undefined, od: undefined, do: undefined, deti: [] }}
            strong
          />
        </div>
        <p className="mx-cap home-hero-cap mx-4 mt-4 desktop:m-0">
          Na fotkách: detský bazén, ranné Tatry z balkóna, rodinná izba s postieľkou.
        </p>
      </div>

      {!data ? (
        <p className="mx-wrap mx-section mx-body" role="status">
          {sk.catalogUnavailable}
        </p>
      ) : null}

      {hotels.length ? (
        <FamilyFavs
          hotels={hotels.map((h) => ({
            slug: h.slug,
            name: h.name,
            city: h.city,
            priceFrom: h.priceFrom,
            scene: hotelScene(h),
            scores: Object.fromEntries(AGE_BANDS.map((b) => [b, h.scores[b].score])) as Record<AgeBand, number | null>,
          }))}
        />
      ) : null}

      <section className="mx-wrap mx-section home-quick" aria-labelledby="home-quick">
        <div className="flex flex-col gap-1.5 desktop:gap-3 desktop:pb-2">
          <p className="mx-eyebrow">Rýchly výber</p>
          <h2 id="home-quick" className="mx-h2 mx-up">
            Pre koho hľadáte?
          </h2>
          <p className="mx-body hidden desktop:block">
            Hotel skvelý pre bábätko môže byť nuda pre desaťročného. Vyberte vek a mapa nižšie sa prepočíta.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <BandTiles best={best} />
        </div>
      </section>

      {collections.length ? (
        <CollectionsRail
          head={
            <div className="flex flex-col gap-1.5 desktop:gap-2">
              <p className="mx-eyebrow">Kolekcie</p>
              <h2 id="home-collections" className="mx-h2 mx-up">
                Vybrali sme za vás
              </h2>
            </div>
          }
        >
          {collections.map((c, i) => (
            <Link key={c.slug} className={`home-col home-col-${(i % 5) + 1}`} href={`/kolekcie/${c.slug}`}>
              <div className="home-col-photo">
                <Scene kind={c.scene} label={`Fotka: ${c.title}`} />
              </div>
              <div className="home-col-body">
                <h3 className="home-col-title">{c.title}</h3>
                <p className="mx-small">
                  {c.top ? `${hotelCount(c.count)} · najlepší ${c.top.name}` : hotelCount(c.count)}
                </p>
              </div>
            </Link>
          ))}
        </CollectionsRail>
      ) : null}

      {mapRegions.length ? (
        <section className="mx-section home-mapsec flex flex-col gap-3.5 desktop:gap-7" aria-labelledby="home-map">
          <div className="mx-4 flex flex-col gap-1.5 desktop:mx-0 desktop:max-w-[640px] desktop:gap-2">
            <p className="mx-eyebrow">Mapa</p>
            <h2 id="home-map" className="mx-h2 mx-up">
              Slovensko podľa regiónov
            </h2>
            <p className="mx-body">
              V krúžku je najlepšie skóre regiónu pre zvolený vek. Vek zmeníte v rýchlom výbere vyššie.
            </p>
          </div>
          <RegionMap regions={mapRegions} />
        </section>
      ) : null}

      <section className="mx-section home-how" aria-labelledby="home-how">
        <div className="home-how-main flex flex-col gap-6 desktop:gap-10">
          <div className="flex flex-col gap-1.5 desktop:max-w-[620px] desktop:gap-2.5">
            <p className="mx-eyebrow">Ako hodnotíme</p>
            <h2 id="home-how" className="mx-h2 mx-up">
              Detský index je rastová tabuľka na zárubni
            </h2>
          </div>
          <ol className="home-steps">
            <li className="home-step">
              <span className="home-step-n" aria-hidden="true">
                1
              </span>
              <div className="home-step-main">
                <h3 className="mx-h3">Pozrieme sa na 60 vecí, ktoré rodič rieši</h3>
                <p className="mx-body">Od postieľky po vzdialenosť k detskému lekárovi. Rozdelené do ôsmich kategórií.</p>
              </div>
              <div className="home-cats home-step-wide">
                {CATEGORY_KEYS.map((c) => (
                  <span key={c} className="home-catitem">
                    <span className="mh-cat-icon">
                      <Icon name={CATEGORY_ICONS[c]} size={22} />
                    </span>
                    {sk.categories[c]}
                  </span>
                ))}
              </div>
            </li>
            <li className="home-step">
              <span className="home-step-n" aria-hidden="true">
                2
              </span>
              <div className="home-step-main">
                <h3 className="mx-h3">Pri každom údaji povieme, odkiaľ ho máme</h3>
                <p className="mx-body">Stav overenia je pri každom parametri. Ukazujeme ho textom aj tvarom bodky.</p>
              </div>
              <ul className="home-verifs home-step-wide">
                {(['verified', 'hotel_claimed', 'parents_reported', 'unknown'] as const).map((v) => (
                  <li key={v}>
                    <VerificationDot status={v} />
                    <b>{sk.verification[v]}</b>
                    <span>{sk.verificationExplained[v]}</span>
                  </li>
                ))}
              </ul>
            </li>
            <li className="home-step">
              <span className="home-step-n" aria-hidden="true">
                3
              </span>
              <div className="home-step-main">
                <h3 className="mx-h3">Skóre počítame pre každý vek zvlášť</h3>
                <p className="mx-body">
                  Hotel, ktorý je rajom pre bábätko, môže desaťročného nudiť. Preto štyri rysky, nie jedno číslo.
                </p>
              </div>
            </li>
          </ol>
        </div>
        {sample ? (
          <div className="mx-card home-sample">
            <div>
              <h3 className="mx-title-card">{sample.name}</h3>
              <p className="mx-small">
                {sample.city}
                {sample.stars ? ` · ${sample.stars}★` : ''}
              </p>
            </div>
            <Zarubna scores={toScoresView(sample.scores)} label={sample.name} />
            {sample.warning ? (
              <p className="mx-warn">
                <Icon name="pozor" size={18} />
                <span>{sample.warning}</span>
              </p>
            ) : null}
          </div>
        ) : null}
        <Link className="mx-link w-fit" href="/metodika">
          Celá metodika
        </Link>
      </section>

      {data?.quotes.length ? (
        <section className="mx-wrap mx-section flex flex-col gap-7 desktop:gap-10" aria-labelledby="home-quotes">
          <div className="flex flex-col gap-1.5 desktop:gap-2">
            <p className="mx-eyebrow">Hlas rodičov</p>
            <h2 id="home-quotes" className="mx-h2 mx-up">
              Čo nám napísali po pobyte
            </h2>
          </div>
          <div className="home-quotes">
            {data.quotes.map((q) => (
              <figure key={`${q.hotelSlug}-${q.text.slice(0, 12)}`} className="home-q">
                {QUOTE_MARK}
                <blockquote>{q.text}</blockquote>
                <figcaption>
                  <b>
                    {q.authorName ?? 'Rodič'}, {kidsText(q.kidsAges)}
                  </b>{' '}
                  · <Link href={`/hotel/${q.hotelSlug}`} className="text-ink-secondary">{q.hotelName}</Link>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mx-wrap mx-section">
        <div className="home-prem">
          <div className="home-prem-copy">
            <span className="home-prem-tag">
              <Icon name="zamok" size={16} />
              Premium · kalkulačka ceny
            </span>
            <h2 className="mx-h2 mx-up">Koľko vás to bude stáť naozaj?</h2>
            <p className="mx-body text-ink">
              Kalkulačka ráta s vekom každého dieťaťa, prístelkou aj daňou z ubytovania.
              <span className="hidden desktop:inline">
                {' '}
                K tomu všetkých 60 parametrov, porovnanie až 4 hotelov a upozornenia na voľné termíny.
              </span>
            </p>
            <ButtonLink variant="premium" href="/premium" className="hidden desktop:inline-flex">
              Získať Premium · 14,90 € / rok
            </ButtonLink>
          </div>
          <div className="home-calc">
            <dl>
              <div>
                <dt>Hotel</dt>
                <dd>{sample?.name ?? '—'}</dd>
              </div>
              <div>
                <dt>Termín</dt>
                <dd>12.–15. 7. · 3 noci</dd>
              </div>
              <div>
                <dt>Kto</dt>
                <dd>2 dospelí, deti 1 a 4</dd>
              </div>
            </dl>
            <div className="home-total">
              <span className="home-total-k">Spolu za pobyt</span>
              <span className="home-blur" role="img" aria-label="Výsledok je dostupný v Premium">
                <Icon name="zamok" size={20} />
                <i style={{ width: 58 }} />
                <i style={{ width: 22 }} />
              </span>
            </div>
          </div>
          <ButtonLink variant="premium" href="/premium" className="w-full desktop:hidden">
            Získať Premium · 14,90 € / rok
          </ButtonLink>
        </div>
      </section>
    </BandProvider>
  )
}
