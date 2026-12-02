import type { Metadata } from 'next'
import { sk } from '@/copy/sk'
import { CatalogUnavailableError, listHotels, listRegions } from '@/lib/catalog/queries'
import { getViewer } from '@/lib/auth/session'
import { getAttributeValues } from '@/lib/catalog/premium'
import { familyAges } from '@/lib/domain/age'
import { FILTERS, parseSearch } from '@/lib/search/params'
import { ResultsView } from '@/components/results/ResultsView'

export const metadata: Metadata = {
  title: 'Výsledky hľadania',
  // Search result pages are not canonical; regions and collections are.
  robots: { index: false, follow: true },
}

export default async function SearchPage({ searchParams }: PageProps<'/hladat'>) {
  const parsed = parseSearch(await searchParams)
  const viewer = await getViewer()
  // Without ?deti, a signed-in family's children (ages on arrival) apply.
  const state = !parsed.deti.length && viewer?.children.length
    ? { ...parsed, deti: familyAges(viewer.children, parsed.od ?? new Date().toISOString().slice(0, 10)) }
    : parsed
  let data
  try {
    data = await Promise.all([listHotels(), listRegions()])
  } catch (err) {
    if (!(err instanceof CatalogUnavailableError)) throw err
    return <p className="mx-wrap mx-body py-12">{sk.catalogUnavailable}</p>
  }
  const [catalog, regions] = data
  const premium = viewer?.premium === true
  // Members get the Premium filter values; the RLS client returns them only
  // with an active subscription, and this page is dynamic (per request).
  const premiumKeys = FILTERS.flatMap((f) => (f.premium && f.test.kind === 'attribute' ? [f.test.key] : []))
  const premiumValues = premium ? await getAttributeValues(premiumKeys) : null
  const hotels = premiumValues ? catalog.map((h) => ({ ...h, premiumValues: premiumValues.get(h.id) ?? {} })) : catalog
  return (
    <ResultsView
      hotels={hotels}
      regions={regions.map((r) => ({ slug: r.slug, name: r.name, bounds: r.bounds }))}
      initial={state}
      isPremium={premium}
    />
  )
}
