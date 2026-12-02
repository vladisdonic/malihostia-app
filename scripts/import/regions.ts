// Regions the OSM import knows: a tourist region is a set of districts
// (okresy, OSM admin_level 6, names exactly as in OSM). Add a row to import
// another region; its intro text is edited in /admin/obsah.

export type ImportRegion = {
  slug: string
  name: string
  districts: readonly string[]
}

export const IMPORT_REGIONS: readonly ImportRegion[] = [
  { slug: 'liptov', name: 'Liptov', districts: ['okres Liptovský Mikuláš', 'okres Ružomberok'] },
]
