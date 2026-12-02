import 'server-only'
import { loadAttributesFresh, rescoreHotels } from '@/lib/admin/rescore'
import { createAdminClient } from '@/lib/supabase/admin'
import { decideAttribute, type CurrentValue } from './aggregate'
import { grantsDue, nextGrantPeriod } from './reward'

// Effects of publishing a review (brief §12). Runs with the service role
// after the moderation action checked the editor: parameters from parent
// answers, reports for editors, the Premium reward, rescoring.

export interface AggregateResult {
  changed: string[]
  reported: string[]
}

/** Recomputes every parent-answerable parameter of a hotel from its published reviews. */
export async function aggregateHotelAnswers(hotelId: string): Promise<AggregateResult> {
  const db = createAdminClient()
  const attributes = (await loadAttributesFresh()).filter((a) => a.valueType === 'bool' && a.reviewQuestion)
  const [reviews, values] = await Promise.all([
    db.from('reviews').select('answers').eq('hotel_id', hotelId).eq('status', 'published'),
    db.from('hotel_attributes').select('attribute_id, value, source, verification, reports_count').eq('hotel_id', hotelId),
  ])
  if (reviews.error) throw new Error(`reviews: ${reviews.error.message}`)
  if (values.error) throw new Error(`hotel_attributes: ${values.error.message}`)

  const current = new Map(values.data.map((v) => [v.attribute_id, v]))
  const result: AggregateResult = { changed: [], reported: [] }
  for (const attr of attributes) {
    const answers = reviews.data
      .map((r) => (r.answers as Record<string, unknown>)[attr.key])
      .filter((a): a is boolean => typeof a === 'boolean')
    const row = current.get(attr.id)
    const now: CurrentValue | null = row
      ? { value: row.value, source: row.source, verification: row.verification, reportsCount: row.reports_count }
      : null
    const decision = decideAttribute(answers, now)
    if (decision.action === 'set') {
      const { error } = await db.from('hotel_attributes').upsert(
        {
          hotel_id: hotelId,
          attribute_id: attr.id,
          value: decision.value,
          detail: null,
          source: 'parents',
          verification: decision.verification,
          evidence_url: null,
          evidence_quote: null,
          reports_count: decision.reportsCount,
          verified_at: new Date().toISOString(),
          verified_by: null,
        },
        { onConflict: 'hotel_id,attribute_id' },
      )
      if (error) throw new Error(`hotel_attributes upsert: ${error.message}`)
      result.changed.push(attr.key)
    } else if (decision.action === 'report') {
      const { data: open } = await db.from('data_reports').select('id').eq('hotel_id', hotelId).eq('attribute_id', attr.id).eq('status', 'open').maybeSingle()
      if (!open) {
        const said = decision.value ? 'áno' : 'nie'
        const { error } = await db.from('data_reports').insert({
          hotel_id: hotelId,
          attribute_id: attr.id,
          user_id: null,
          message: `Rodičia v ${decision.agreeing} z ${decision.total} recenzií odpovedali „${said}“ na otázku „${attr.reviewQuestion}“, v katalógu je opačná hodnota. Overte ju prosím.`,
        })
        if (error) throw new Error(`data_reports: ${error.message}`)
        result.reported.push(attr.key)
      }
    }
  }
  if (result.changed.length) await rescoreHotels([hotelId])
  return result
}

/** Grants a year of Premium for every 3 published reviews of the author. */
export async function grantReviewRewards(userId: string): Promise<number> {
  const db = createAdminClient()
  const [published, grants] = await Promise.all([
    db.from('reviews').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('status', 'published'),
    db.from('premium_grants').select('valid_until').eq('user_id', userId).eq('reason', 'review_reward').order('valid_until', { ascending: false }),
  ])
  if (published.error || grants.error) throw new Error(`reward: ${published.error?.message ?? grants.error?.message}`)
  const due = grantsDue(published.count ?? 0, grants.data.length)
  let latest = grants.data[0] ? new Date(grants.data[0].valid_until) : null
  for (let i = 0; i < due; i++) {
    const period = nextGrantPeriod(new Date(), latest)
    const { error } = await db.from('premium_grants').insert({
      user_id: userId,
      reason: 'review_reward',
      valid_from: period.from.toISOString(),
      valid_until: period.until.toISOString(),
      note: 'Odmena za 3 zverejnené recenzie',
    })
    if (error) throw new Error(`premium_grants: ${error.message}`)
    latest = period.until
  }
  return due
}

export async function publishedReviewCount(userId: string): Promise<number> {
  const { count, error } = await createAdminClient().from('reviews').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('status', 'published')
  if (error) throw new Error(error.message)
  return count ?? 0
}
