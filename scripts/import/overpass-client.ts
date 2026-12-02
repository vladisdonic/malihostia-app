// Shared helpers of the import scripts: Overpass with retries, paged reads
// from PostgREST and batching. OVERPASS_URL overrides the public endpoint.

import type { OsmElement } from '../../src/lib/import/osm-normalize'

const RETRY_STATUSES = new Set([429, 502, 503, 504])

/** The public Overpass instance answers 429/504 when busy; retry with a growing pause. */
export async function fetchOverpass(query: string, attempt = 1): Promise<OsmElement[]> {
  const res = await fetch(process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
      'user-agent': 'malihostia-import/1 (+https://malihostia.sk)',
    },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(200_000),
  })
  if (RETRY_STATUSES.has(res.status) && attempt < 4) {
    const wait = attempt * 20
    console.log(`· Overpass ${res.status}, retrying in ${wait} s`)
    await new Promise((r) => setTimeout(r, wait * 1000))
    return fetchOverpass(query, attempt + 1)
  }
  if (!res.ok) throw new Error(`Overpass ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const json = (await res.json()) as { elements?: OsmElement[]; remark?: string }
  if (json.remark) throw new Error(`Overpass: ${json.remark}`)
  return json.elements ?? []
}

/** Reads every page (PostgREST caps a response at 1000 rows). */
export async function selectAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < 1000) return rows
  }
}

export function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
