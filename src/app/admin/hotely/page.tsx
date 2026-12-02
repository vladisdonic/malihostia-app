import type { Metadata } from 'next'
import Link from 'next/link'
import * as z from 'zod'
import { HotelsTable } from '@/components/admin/HotelsTable'
import { sk } from '@/copy/sk'
import { ADMIN_HOTELS_PAGE_SIZE, listAdminHotels } from '@/lib/admin/queries'

export const metadata: Metadata = { title: sk.admin.hotels.title }
// Bulk questionnaires send e-mails one by one.
export const maxDuration = 120

const filtersSchema = z.object({
  q: z.string().max(100).optional().catch(undefined),
  stav: z.enum(['draft', 'published', 'hidden']).optional().catch(undefined),
  pokrytie: z.coerce.number().int().min(1).max(100).optional().catch(undefined),
  overenie: z.coerce.number().int().min(1).max(3650).optional().catch(undefined),
  strana: z.coerce.number().int().min(1).max(1000).catch(1),
})

export default async function AdminHotelsPage({ searchParams }: PageProps<'/admin/hotely'>) {
  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))
  const f = filtersSchema.parse(raw)
  const { rows: hotels, total } = await listAdminHotels({
    q: f.q,
    status: f.stav,
    coverageBelow: f.pokrytie ? f.pokrytie / 100 : undefined,
    verifiedOlderThanDays: f.overenie,
    page: f.strana,
  })
  const pages = Math.max(1, Math.ceil(total / ADMIN_HOTELS_PAGE_SIZE))
  const t = sk.admin.hotels

  const pageHref = (page: number) => {
    const params = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string' && e[0] !== 'strana'))
    params.set('strana', String(page))
    return `/admin/hotely?${params.toString()}`
  }

  return (
    <div className="adm-page">
      <div className="adm-head">
        <h1 className="mx-h1">{t.title}</h1>
        <Link className="mh-btn mh-btn-primary mh-btn-sm no-underline" href="/admin/hotely/novy">
          {t.add}
        </Link>
      </div>
      <form className="adm-filters" method="get">
        <label>
          <span className="sr-only">{t.search}</span>
          <input className="adm-input" type="search" name="q" defaultValue={f.q} placeholder={t.search} />
        </label>
        <label>
          <span className="adm-label">{t.filterStatus}</span>
          <select className="adm-input" name="stav" defaultValue={f.stav ?? ''}>
            <option value="">{t.any}</option>
            {(['draft', 'published', 'hidden'] as const).map((s) => (
              <option key={s} value={s}>
                {sk.admin.status[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="adm-label">{t.filterCoverage}</span>
          <select className="adm-input" name="pokrytie" defaultValue={f.pokrytie ?? ''}>
            <option value="">{t.any}</option>
            {[50, 70, 90].map((n) => (
              <option key={n} value={n}>
                {t.coverageBelow(n)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="adm-label">{t.filterVerified}</span>
          <select className="adm-input" name="overenie" defaultValue={f.overenie ?? ''}>
            <option value="">{t.any}</option>
            {[90, 180, 365].map((n) => (
              <option key={n} value={n}>
                {t.verifiedOlder(n)}
              </option>
            ))}
          </select>
        </label>
        <button className="mh-btn mh-btn-secondary mh-btn-sm" type="submit">
          {t.filter}
        </button>
      </form>

      <HotelsTable rows={hotels} />
      {total > 0 || f.strana > 1 ? (
        <nav className="adm-actions" aria-label={t.page(f.strana, pages, total)}>
          <span className="mx-small">{t.page(f.strana, pages, total)}</span>
          {f.strana > 1 ? (
            <Link className="mx-link" href={pageHref(Math.min(f.strana - 1, pages))}>
              {t.prev}
            </Link>
          ) : null}
          {f.strana < pages ? (
            <Link className="mx-link" href={pageHref(f.strana + 1)}>
              {t.next}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}
