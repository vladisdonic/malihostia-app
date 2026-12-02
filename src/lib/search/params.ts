// Search state lives in the URL so it can be shared and indexed:
//   /hladat?region=liptov&od=2027-07-12&do=2027-07-15&deti=1,4&f=bazen,animatori&zoradit=index&pohlad=mapa

import * as z from 'zod'

export const SORTS = ['index', 'cena', 'rodicia'] as const
export type Sort = (typeof SORTS)[number]

export const VIEWS = ['zoznam', 'mapa'] as const
export type View = (typeof VIEWS)[number]

export interface FilterDefinition {
  id: string
  label: string
  premium: boolean
  /** Attribute-based filters read `filterValues`; others read hotel columns. */
  test:
    | { kind: 'attribute'; key: string; equals?: unknown; notEquals?: unknown; max?: number }
    | { kind: 'pets' }
    | { kind: 'vouchers' }
    | { kind: 'price'; max: number }
}

// Free filters (~8) and Premium filters, labels verbatim from the prototype.
export const FILTERS: FilterDefinition[] = [
  { id: 'bazen', label: 'Bazén', premium: false, test: { kind: 'attribute', key: 'pool', equals: true } },
  { id: 'animatori', label: 'Animátori', premium: false, test: { kind: 'attribute', key: 'animators', notEquals: 'none' } },
  { id: 'menu', label: 'Detské menu', premium: false, test: { kind: 'attribute', key: 'kids_menu', equals: true } },
  { id: 'rodinna', label: 'Rodinná izba', premium: false, test: { kind: 'attribute', key: 'family_room', equals: true } },
  { id: 'poukaz', label: 'Rekreačný poukaz', premium: false, test: { kind: 'vouchers' } },
  { id: 'pes', label: 'So psom', premium: false, test: { kind: 'pets' } },
  { id: 'cena', label: 'Do 120 €', premium: false, test: { kind: 'price', max: 120 } },
  { id: 'slovensky', label: 'Animátori po slovensky', premium: true, test: { kind: 'attribute', key: 'animators_slovak', equals: true } },
  { id: 'plytky', label: 'Plytký bazén pre batoľatá', premium: true, test: { kind: 'attribute', key: 'shallow_area', equals: true } },
  { id: 'pohotovost', label: 'Pohotovosť do 20 min', premium: true, test: { kind: 'attribute', key: 'er_distance_min', max: 20 } },
  { id: 'kuchynka', label: 'Kuchynka v izbe', premium: true, test: { kind: 'attribute', key: 'kitchenette', equals: true } },
]

const FILTER_IDS = new Set(FILTERS.map((f) => f.id))

const csvParts = z
  .string()
  .optional()
  .transform((v) => (v ? v.split(',').filter(Boolean) : []))

const isoDate = z.iso.date().optional().catch(undefined)

export const searchSchema = z.object({
  region: z.string().regex(/^[a-z0-9-]+$/).optional().catch(undefined),
  od: isoDate,
  do: isoDate,
  deti: csvParts.transform((parts) => parts.map(Number)).pipe(z.array(z.number().int().min(0).max(17))).catch([]),
  f: csvParts.transform((ids) => ids.filter((id) => FILTER_IDS.has(id))).catch([]),
  zoradit: z.enum(SORTS).catch('index').default('index'),
  pohlad: z.enum(VIEWS).catch('zoznam').default('zoznam'),
})

export type SearchState = z.infer<typeof searchSchema>

type RawParams = Record<string, string | string[] | undefined>

export function parseSearch(params: RawParams): SearchState {
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))
  const state = searchSchema.parse(flat)
  // Drop an inverted date range instead of guessing.
  if (state.od && state.do && state.do <= state.od) return { ...state, od: undefined, do: undefined }
  return { ...state, deti: state.deti.slice(0, 8) }
}

/** Canonical query string (stable key order, defaults omitted). */
export function searchToQuery(state: Partial<SearchState>): string {
  const q = new URLSearchParams()
  if (state.region) q.set('region', state.region)
  if (state.od) q.set('od', state.od)
  if (state.do) q.set('do', state.do)
  if (state.deti?.length) q.set('deti', state.deti.join(','))
  if (state.f?.length) q.set('f', [...state.f].sort().join(','))
  if (state.zoradit && state.zoradit !== 'index') q.set('zoradit', state.zoradit)
  if (state.pohlad && state.pohlad !== 'zoznam') q.set('pohlad', state.pohlad)
  const s = q.toString()
  return s ? `?${s}` : ''
}
