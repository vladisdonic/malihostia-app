import type { Metadata } from 'next'
import Link from 'next/link'
import { sk } from '@/copy/sk'
import { loadAttributesFresh } from '@/lib/admin/rescore'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import { formatDate, slovakDate } from '@/lib/format/sk'
import type { AttributeValue } from '@/lib/domain/types'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { DecideForm } from '@/components/admin/ModerationForms'

export const metadata: Metadata = { title: sk.admin.claims.title }

// Hotel claims to verify by phone and values proposed by hoteliers
// (brief §13). The layout already checked the editor role.

export default async function AdminHoteliersPage() {
  const supabase = await createClient()
  const [claims, edits, attributes] = await Promise.all([
    supabase.from('hotel_claims').select('id, user_id, message, created_at, hotels!inner(id, name, website, phone)').eq('status', 'pending').order('created_at'),
    supabase
      .from('hotel_edit_suggestions')
      .select('id, hotel_id, attribute_id, proposed_value, proposed_detail, evidence_url, created_at, hotels!inner(id, name)')
      .eq('status', 'pending')
      .order('created_at'),
    loadAttributesFresh(),
  ])
  const attrById = new Map(attributes.map((a) => [a.id, a]))

  // Requester e-mails live in auth.users (service role only).
  const admin = createAdminClient()
  const emails = new Map<string, string | null>()
  for (const c of claims.data ?? []) {
    if (emails.has(c.user_id)) continue
    const { data } = await admin.auth.admin.getUserById(c.user_id)
    emails.set(c.user_id, data.user?.email ?? null)
  }
  // Current values of the parameters in question.
  const editRows = edits.data ?? []
  const current = editRows.length
    ? await admin
        .from('hotel_attributes')
        .select('hotel_id, attribute_id, value, detail')
        .in('hotel_id', [...new Set(editRows.map((e) => e.hotel_id))])
        .in('attribute_id', [...new Set(editRows.map((e) => e.attribute_id))])
    : { data: [] }
  const currentOf = (hotelId: string, attributeId: string) => (current.data ?? []).find((v) => v.hotel_id === hotelId && v.attribute_id === attributeId)

  const t = sk.admin.claims
  return (
    <div className="adm-page">
      <h1 className="mx-h1">{t.title}</h1>

      <section className="adm-page" aria-labelledby="admClaims">
        <h2 className="mx-h2" id="admClaims">
          {t.claimsTitle}
        </h2>
        <p className="mx-small">{t.claimsLead}</p>
        {!claims.data?.length ? <p className="mx-body">{t.claimsEmpty}</p> : null}
        {(claims.data ?? []).map((c) => {
          const hotel = c.hotels as unknown as { id: string; name: string; website: string | null; phone: string | null }
          return (
            <article key={c.id} className="adm-card" data-testid="hotel-claim">
              <h3 className="mx-h3">{hotel.name}</h3>
              <p className="mx-small">
                {t.requester(emails.get(c.user_id) ?? null)} · {formatDate(slovakDate(c.created_at))}
              </p>
              {c.message ? <p className="mx-body text-ink">{c.message}</p> : null}
              <p className="mx-small">
                {hotel.website ? (
                  <a className="mx-link" href={hotel.website} target="_blank" rel="noopener noreferrer">
                    {t.website}
                  </a>
                ) : null}
                {hotel.phone ? ` · ${hotel.phone}` : ''}
              </p>
              <DecideForm id={c.id} kind="claim" />
            </article>
          )
        })}
      </section>

      <section className="adm-page" aria-labelledby="admEdits">
        <h2 className="mx-h2" id="admEdits">
          {t.editsTitle}
        </h2>
        {!editRows.length ? <p className="mx-body">{t.editsEmpty}</p> : null}
        {editRows.map((e) => {
          const hotel = e.hotels as unknown as { id: string; name: string }
          const attr = attrById.get(e.attribute_id)
          if (!attr) return null
          const now = currentOf(e.hotel_id, e.attribute_id)
          return (
            <article key={e.id} className="adm-card" data-testid="hotel-edit">
              <h3 className="mx-h3">
                <Link className="mx-link" href={`/admin/hotely/${hotel.id}`}>
                  {hotel.name}
                </Link>{' '}
                · {attr.label}
              </h3>
              <p className="mx-small">
                {t.current}: {formatAttributeValue(attr, (now?.value ?? null) as AttributeValue | null, now?.detail ?? null)}
              </p>
              <p className="mx-body text-ink">
                {t.proposed}: <b>{formatAttributeValue(attr, e.proposed_value as AttributeValue, e.proposed_detail)}</b>
              </p>
              {e.evidence_url ? (
                <a className="mx-link" href={e.evidence_url} target="_blank" rel="noopener noreferrer nofollow">
                  {t.evidence}
                </a>
              ) : null}
              <DecideForm id={e.id} kind="edit" />
            </article>
          )
        })}
      </section>
    </div>
  )
}
