import type { Metadata } from 'next'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { createClient } from '@/lib/supabase/server'
import { ResolveReportForm } from '@/components/admin/ModerationForms'

export const metadata: Metadata = { title: sk.admin.reports.title }

export default async function AdminReportsPage() {
  const supabase = await createClient()
  const { data: reports } = await supabase
    .from('data_reports')
    .select('id, message, user_id, created_at, hotels(id, name), attributes(label)')
    .eq('status', 'open')
    .order('created_at')
  const t = sk.admin.reports
  return (
    <div className="adm-page">
      <h1 className="mx-h1">{t.title}</h1>
      {!reports?.length ? <p className="mx-body">{t.empty}</p> : null}
      {(reports ?? []).map((r) => {
        const hotel = r.hotels as unknown as { id: string; name: string } | null
        const attr = r.attributes as unknown as { label: string } | null
        return (
          <article key={r.id} className="adm-card" data-testid="data-report">
            <h2 className="mx-h3">
              {hotel?.name ?? '—'}
              {attr ? ` · ${attr.label}` : ''}
            </h2>
            <p className="mx-body text-ink">{r.message}</p>
            <p className="mx-small">{t.from(r.user_id ? t.user : t.parents)}</p>
            <div className="adm-actions">
              {hotel ? (
                <Link className="mx-link" href={`/admin/hotely/${hotel.id}`}>
                  {t.openHotel}
                </Link>
              ) : null}
              <ResolveReportForm id={r.id} />
            </div>
          </article>
        )
      })}
    </div>
  )
}
