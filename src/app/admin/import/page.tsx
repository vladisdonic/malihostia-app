import type { Metadata } from 'next'
import Link from 'next/link'
import * as z from 'zod'
import { ImportCandidates } from '@/components/admin/ImportCandidates'
import { sk } from '@/copy/sk'
import { IMPORT_PAGE_SIZE, listImportCandidates, type ImportFilters } from '@/lib/admin/import-queries'

export const metadata: Metadata = { title: sk.admin.import.title }

const STATUSES = ['new', 'created', 'linked', 'rejected'] as const
const TYPES = ['hotel', 'penzion', 'chata'] as const

const filtersSchema = z.object({
  q: z.string().max(100).optional().catch(undefined),
  region: z.uuid().optional().catch(undefined),
  typ: z.enum(TYPES).optional().catch(undefined),
  web: z.enum(['s', 'bez']).optional().catch(undefined),
  stav: z.enum(STATUSES).catch('new'),
  duplicity: z.literal('1').optional().catch(undefined),
  strana: z.coerce.number().int().min(1).max(1000).catch(1),
})

export default async function AdminImportPage({ searchParams }: PageProps<'/admin/import'>) {
  const raw = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]))
  const f = filtersSchema.parse(raw)
  const filters: ImportFilters = {
    q: f.q,
    regionId: f.region,
    type: f.typ,
    web: f.web,
    status: f.stav,
    duplicatesOnly: f.duplicity === '1',
    page: f.strana,
  }
  const { rows, total, regions } = await listImportCandidates(filters)
  const pages = Math.max(1, Math.ceil(total / IMPORT_PAGE_SIZE))
  const t = sk.admin.import

  const pageHref = (page: number) => {
    const params = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string' && e[0] !== 'strana'))
    params.set('strana', String(page))
    return `/admin/import?${params.toString()}`
  }

  return (
    <div className="adm-page">
      <div className="adm-head">
        <h1 className="mx-h1">{t.title}</h1>
      </div>
      <p className="mx-body">{t.lead}</p>
      <form className="adm-filters" method="get">
        <label>
          <span className="sr-only">{t.search}</span>
          <input className="adm-input" type="search" name="q" defaultValue={f.q} placeholder={t.search} />
        </label>
        <label>
          <span className="adm-label">{t.filterRegion}</span>
          <select className="adm-input" name="region" defaultValue={f.region ?? ''}>
            <option value="">{t.any}</option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="adm-label">{t.filterType}</span>
          <select className="adm-input" name="typ" defaultValue={f.typ ?? ''}>
            <option value="">{t.any}</option>
            {TYPES.map((type) => (
              <option key={type} value={type}>
                {t.types[type]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="adm-label">{t.filterWeb}</span>
          <select className="adm-input" name="web" defaultValue={f.web ?? ''}>
            <option value="">{t.any}</option>
            <option value="s">{t.withWeb}</option>
            <option value="bez">{t.withoutWeb}</option>
          </select>
        </label>
        <label>
          <span className="adm-label">{t.filterStatus}</span>
          <select className="adm-input" name="stav" defaultValue={f.stav}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.status[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="adm-check">
          <input type="checkbox" name="duplicity" value="1" defaultChecked={filters.duplicatesOnly} />
          {t.duplicatesOnly}
        </label>
        <button className="mh-btn mh-btn-secondary mh-btn-sm" type="submit">
          {t.filter}
        </button>
      </form>

      {/* key: a new page or filter starts with an empty selection */}
      <ImportCandidates key={JSON.stringify(filters)} rows={rows} />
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
