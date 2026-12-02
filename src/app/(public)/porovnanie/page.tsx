import type { Metadata } from 'next'
import * as z from 'zod'
import { sk } from '@/copy/sk'
import { getViewer } from '@/lib/auth/session'
import { getHotelValues, getPricingRules } from '@/lib/catalog/premium'
import { CatalogUnavailableError, getAttributes, listHotels, type HotelSummary } from '@/lib/catalog/queries'
import { hotelPlace, hotelScene } from '@/lib/catalog/view'
import { buildCompareTable } from '@/lib/compare/table'
import { familyAges } from '@/lib/domain/age'
import { estimateStayPrice, nightsBetween } from '@/lib/domain/pricing'
import { kidsText, slovakDate } from '@/lib/format/sk'
import { getMyLists } from '@/lib/lists/queries'
import { activeBands } from '@/lib/search/filter'
import { parseSearch, searchToQuery } from '@/lib/search/params'
import { CompareLocked, CompareView, type CompareColumn } from '@/components/compare/CompareView'
import { ButtonLink } from '@/components/ui/Button'

// Porovnanie (Premium): 2–4 hotels side by side. Dynamic per request; Premium
// values come from the member's RLS client, so free visitors never receive
// them (they get the locked state instead).

export const metadata: Metadata = { title: sk.compare.title, robots: { index: false, follow: false } }

const MAX_COMPARE = 4

const slugsSchema = z
  .string()
  .optional()
  .transform((v) => [...new Set((v ?? '').split(',').filter((s) => /^[a-z0-9-]{1,120}$/.test(s)))].slice(0, MAX_COMPARE))

function column(h: HotelSummary): CompareColumn {
  return {
    slug: h.slug,
    name: h.name,
    place: hotelPlace(h),
    scene: hotelScene(h),
    priceFrom: h.priceFrom,
    scores: { '0-2': h.scores['0-2'].score, '3-6': h.scores['3-6'].score, '7-12': h.scores['7-12'].score, '13+': h.scores['13+'].score },
  }
}

export default async function ComparePage({ searchParams }: PageProps<'/porovnanie'>) {
  const raw = await searchParams
  const slugs = slugsSchema.parse(Array.isArray(raw.h) ? raw.h[0] : raw.h)
  const search = parseSearch(raw)
  let catalog: HotelSummary[]
  try {
    catalog = await listHotels()
  } catch (err) {
    if (!(err instanceof CatalogUnavailableError)) throw err
    return <p className="mx-wrap mx-body py-12">{sk.catalogUnavailable}</p>
  }
  const chosen = slugs.map((s) => catalog.find((h) => h.slug === s)).filter((h): h is HotelSummary => !!h)
  const backHref = `/hladat${searchToQuery({ ...search, f: [], zoradit: 'index', pohlad: 'zoznam' })}`
  const selfHref = `/porovnanie?h=${chosen.map((h) => h.slug).join(',')}${searchToQuery({ deti: search.deti, od: search.od, do: search.do }).replace('?', '&')}`

  if (chosen.length < 2) {
    return (
      <div className="ls">
        <h1 className="mx-display mt-7">{sk.compare.title}</h1>
        <p className="mx-body">{sk.compare.tooFew}</p>
        <ButtonLink variant="primary" href={backHref} className="w-fit">
          {sk.compare.toResults}
        </ButtonLink>
      </div>
    )
  }

  const viewer = await getViewer()
  if (!viewer?.premium) {
    return <CompareLocked columns={chosen.map(column)} backHref={backHref} returnTo={selfHref} />
  }

  const ages = search.deti.length ? search.deti : familyAges(viewer.children, search.od ?? slovakDate(new Date()))
  const bands = activeBands(ages)
  const stay = search.od && search.do ? { od: search.od, do: search.do, nights: nightsBetween(search.od, search.do).length } : null
  const today = slovakDate(new Date())

  const [attributes, values, stayTotals, lists] = await Promise.all([
    getAttributes(),
    getHotelValues(chosen.map((h) => h.id)),
    stay
      ? Promise.all(
          chosen.map(async (h) => {
            const pricing = await getPricingRules(h.slug)
            if (!pricing) return null
            const estimate = estimateStayPrice(pricing.rules, { checkIn: stay.od, checkOut: stay.do, adults: 2, childrenAges: ages, board: 'breakfast' }, today)
            return estimate.status === 'ok' ? estimate.total : null
          }),
        )
      : Promise.resolve(null),
    getMyLists(viewer.id).catch(() => []),
  ])

  const sections = buildCompareTable(
    chosen.map((h, i) => ({
      slug: h.slug,
      scores: h.scores,
      priceFrom: h.priceFrom,
      values: values.get(h.id) ?? {},
      stayTotal: stayTotals ? stayTotals[i] : undefined,
    })),
    attributes,
    bands,
    stay ? { nights: stay.nights } : undefined,
  )

  const chosenSlugs = new Set(chosen.map((h) => h.slug))
  const saved = [...new Map(lists.flatMap((l) => l.items.map((i) => [i.hotel.slug, i.hotel] as const))).values()].filter((h) => !chosenSlugs.has(h.slug))
  const nearby = catalog.filter((h) => !chosenSlugs.has(h.slug) && h.region.slug === chosen[0].region.slug && !saved.some((s) => s.slug === h.slug))
  const candidates = {
    saved: saved.slice(0, 6).map((h) => ({ slug: h.slug, name: h.name, place: hotelPlace(h), scene: hotelScene(h) })),
    nearby: nearby.slice(0, 6).map((h) => ({ slug: h.slug, name: h.name, place: hotelPlace(h), scene: hotelScene(h) })),
  }

  return (
    <CompareView
      columns={chosen.map(column)}
      sections={sections}
      bands={bands}
      kids={ages.length ? kidsText(ages) : null}
      backHref={backHref}
      query={{ deti: search.deti, od: search.od, do: search.do }}
      candidates={candidates}
    />
  )
}
