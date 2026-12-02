import 'server-only'
import { attributeFromRow } from '@/lib/domain/attributes'
import type { AttributeDefinition } from '@/lib/domain/types'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashToken, isTokenShape } from './token'

// A questionnaire behind its link token. Read with the service role after the
// token check; the page only ever sees the hotel name and the questions.

export interface OpenQuestionnaire {
  id: string
  hotelId: string
  hotelName: string
  /** In the frozen order (most coverage first). */
  attributes: AttributeDefinition[]
  attributeIds: Record<string, string>
}

export type QuestionnaireLookup = { state: 'open'; questionnaire: OpenQuestionnaire } | { state: 'closed' } | { state: 'missing' }

export async function findQuestionnaire(token: string): Promise<{ id: string; hotelId: string; openedAt: string | null } | null> {
  if (!isTokenShape(token)) return null
  const { data } = await createAdminClient().from('hotel_questionnaires').select('id, hotel_id, opened_at').eq('token_hash', hashToken(token)).maybeSingle()
  return data ? { id: data.id, hotelId: data.hotel_id, openedAt: data.opened_at } : null
}

export async function loadQuestionnaire(token: string): Promise<QuestionnaireLookup> {
  if (!isTokenShape(token)) return { state: 'missing' }
  const db = createAdminClient()
  const { data: q, error } = await db
    .from('hotel_questionnaires')
    .select('id, hotel_id, attribute_ids, expires_at, submitted_at, hotels!inner(name)')
    .eq('token_hash', hashToken(token))
    .maybeSingle()
  if (error) throw new Error(`hotel_questionnaires: ${error.message}`)
  if (!q) return { state: 'missing' }
  if (q.submitted_at || new Date(q.expires_at) <= new Date()) return { state: 'closed' }

  const { data: rows, error: attrError } = await db.from('attributes').select('*').in('id', q.attribute_ids)
  if (attrError) throw new Error(`attributes: ${attrError.message}`)
  const byId = new Map(rows.map((r) => [r.id, attributeFromRow(r)]))
  const attributeIds = Object.fromEntries(rows.map((r) => [r.key, r.id]))
  return {
    state: 'open',
    questionnaire: {
      id: q.id,
      hotelId: q.hotel_id,
      hotelName: q.hotels.name,
      attributes: q.attribute_ids.map((id) => byId.get(id)).filter((a): a is AttributeDefinition => a !== undefined),
      attributeIds,
    },
  }
}

/** First visit only; failures do not block the form. */
export async function markOpened(id: string): Promise<boolean> {
  const { data } = await createAdminClient().from('hotel_questionnaires').update({ opened_at: new Date().toISOString() }).eq('id', id).is('opened_at', null).select('id')
  return Boolean(data?.length)
}
