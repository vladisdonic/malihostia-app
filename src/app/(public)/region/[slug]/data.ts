import { CatalogUnavailableError, listCollections, listHotels, listRegions } from '@/lib/catalog/queries'

export async function loadRegion(slug: string) {
  try {
    const [regions, hotels, collections] = await Promise.all([listRegions(), listHotels(), listCollections()])
    const region = regions.find((r) => r.slug === slug)
    if (!region) return null
    return {
      region,
      hotels: hotels.filter((h) => h.region.slug === slug),
      allHotels: hotels,
      otherRegions: regions.filter((r) => r.slug !== slug),
      collections,
    }
  } catch (err) {
    if (err instanceof CatalogUnavailableError) return null
    throw err
  }
}

export async function regionSlugs(): Promise<string[]> {
  try {
    return (await listRegions()).map((r) => r.slug)
  } catch (err) {
    if (err instanceof CatalogUnavailableError) return []
    throw err
  }
}
