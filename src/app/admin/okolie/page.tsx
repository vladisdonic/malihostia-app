import type { Metadata } from 'next'
import * as z from 'zod'
import { SurroundingsReview } from '@/components/admin/SurroundingsReview'
import { sk } from '@/copy/sk'
import { listSurroundingsSuggestions } from '@/lib/admin/surroundings-queries'

export const metadata: Metadata = { title: sk.admin.surroundings.title }
// Approving a region rescores all of its hotels.
export const maxDuration = 120

const filtersSchema = z.object({ region: z.uuid().optional().catch(undefined) })

export default async function AdminSurroundingsPage({ searchParams }: PageProps<'/admin/okolie'>) {
  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))
  const f = filtersSchema.parse(raw)
  const { regions, regionId, rows } = await listSurroundingsSuggestions(f.region)
  const t = sk.admin.surroundings

  return (
    <div className="adm-page">
      <div className="adm-head">
        <h1 className="mx-h1">{t.title}</h1>
      </div>
      <p className="mx-body">{t.lead}</p>
      {regions.length > 1 ? (
        <form className="adm-filters" method="get">
          <label>
            <span className="adm-label">{t.region}</span>
            <select className="adm-input" name="region" defaultValue={regionId ?? ''}>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.pending})
                </option>
              ))}
            </select>
          </label>
          <button className="mh-btn mh-btn-secondary mh-btn-sm" type="submit">
            {t.show}
          </button>
        </form>
      ) : null}
      <SurroundingsReview rows={rows} />
    </div>
  )
}
