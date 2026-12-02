import type { Metadata } from 'next'
import { sk } from '@/copy/sk'
import { getMethodology } from '@/lib/admin/queries'
import { CATEGORY_KEYS } from '@/lib/domain/types'
import { WeightsEditor } from '@/components/admin/WeightsEditor'

export const metadata: Metadata = { title: sk.admin.methodology.title }
// Saving rescores every hotel.
export const maxDuration = 120

function when(iso: string): string {
  return new Intl.DateTimeFormat('sk-SK', { timeZone: 'Europe/Bratislava', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
}

export default async function MethodologyAdminPage() {
  const { attributes, changes, version } = await getMethodology()
  const t = sk.admin.methodology
  return (
    <div className="adm-page">
      <h1 className="mx-h1">{t.title}</h1>
      <p className="mx-body">{t.lead}</p>
      <p className="mx-small">{t.version(version)}</p>
      {CATEGORY_KEYS.map((c) => (
        <section key={c} className="adm-card" aria-label={sk.categories[c]}>
          <h2 className="mx-h3">{sk.categories[c]}</h2>
          {attributes
            .filter((a) => a.categoryKey === c)
            .map((a) => (
              <WeightsEditor key={a.key} attr={a} />
            ))}
        </section>
      ))}
      <section className="adm-card" aria-labelledby="adm-history">
        <h2 id="adm-history" className="mx-h3">
          {t.history}
        </h2>
        {changes.length ? (
          <ul className="adm-list">
            {changes.map((ch) => (
              <li key={ch.id}>
                <b>{ch.attributes.label}</b> <span className="mx-small">{when(ch.created_at)}</span>
                {ch.note ? <span className="block">{ch.note}</span> : null}
                <code className="adm-mono block">
                  {JSON.stringify(ch.before)} → {JSON.stringify(ch.after)}
                </code>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mx-small">{t.noHistory}</p>
        )}
      </section>
    </div>
  )
}
