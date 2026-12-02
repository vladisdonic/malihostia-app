import 'server-only'
import { mockCrawl } from '@/lib/ai/fixtures/mock-pages'
import { extractionProvider } from '@/lib/ai/providers'
import { validatePricing, validateSuggestions } from '@/lib/ai/validate-suggestions'
import { crawlHotel, type CrawlResult } from '@/lib/crawl/crawl-hotel'
import { CrawlError } from '@/lib/crawl/fetch-page'
import { serverEnv } from '@/lib/env.server'
import { checkPublicUrl } from '@/lib/security/url-guard'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAttributesFresh } from './rescore'

// Admin AI extraction (brief §14): crawl the hotel's own website, let the
// model propose values with evidence, keep only what passes the mechanical
// checks, and store everything as *pending* suggestions. Nothing is
// published without an editor.

export type ExtractionOutcome =
  | { ok: true; runId: string; suggestions: number; prices: number; dropped: number; pages: number; costUsd: number | null }
  | { ok: false; runId: string | null; error: 'url' | 'crawl' | 'model' | 'save'; detail: string }

export async function runExtraction(input: { hotelId: string; url: string; userId: string }): Promise<ExtractionOutcome> {
  const env = serverEnv()
  const check = env.MOCK_AI ? { ok: true as const } : await checkPublicUrl(input.url)
  if (!check.ok) return { ok: false, runId: null, error: 'url', detail: check.reason }

  const db = createAdminClient()
  const { data: hotel, error: hotelError } = await db.from('hotels').select('id, name').eq('id', input.hotelId).single()
  if (hotelError || !hotel) return { ok: false, runId: null, error: 'save', detail: hotelError?.message ?? 'hotel not found' }

  const provider = extractionProvider()
  const { data: run, error: runError } = await db
    .from('ai_extraction_runs')
    .insert({ hotel_id: hotel.id, source_url: input.url, status: 'running', model: provider.model, created_by: input.userId })
    .select('id')
    .single()
  if (runError || !run) return { ok: false, runId: null, error: 'save', detail: runError?.message ?? 'run not created' }

  const fail = async (error: 'crawl' | 'model' | 'save', detail: string): Promise<ExtractionOutcome> => {
    await db.from('ai_extraction_runs').update({ status: 'failed', error: detail.slice(0, 1000), finished_at: new Date().toISOString() }).eq('id', run.id)
    return { ok: false, runId: run.id, error, detail }
  }

  let crawl: CrawlResult
  try {
    crawl = env.MOCK_AI ? mockCrawl(input.url) : await crawlHotel(input.url)
  } catch (err) {
    return fail('crawl', err instanceof CrawlError ? `${err.code}: ${err.message}` : String(err))
  }

  const attributes = await loadAttributesFresh()
  let response
  try {
    response = await provider.extract({ hotelName: hotel.name, pages: crawl.pages, attributes })
  } catch (err) {
    return fail('model', err instanceof Error ? err.message : String(err))
  }

  const checked = validateSuggestions(response.output.attributes, attributes, crawl.pages)
  const prices = validatePricing(response.output.pricing, crawl.pages)
  const attributeId = new Map(attributes.map((a) => [a.key, a.id]))

  // A new run replaces AI suggestions nobody has decided on yet (OSM and questionnaire ones stay).
  await db.from('attribute_suggestions').delete().eq('hotel_id', hotel.id).eq('status', 'pending').eq('origin', 'ai')
  await db.from('pricing_rule_suggestions').delete().eq('hotel_id', hotel.id).eq('status', 'pending')

  if (checked.kept.length) {
    const { error } = await db.from('attribute_suggestions').insert(
      checked.kept.map((s) => ({
        run_id: run.id,
        hotel_id: hotel.id,
        attribute_id: attributeId.get(s.key)!,
        value: s.value,
        detail: s.detail,
        evidence_quote: s.evidenceQuote,
        source_url: s.sourceUrl,
        confidence: Math.round(s.confidence * 100) / 100,
      })),
    )
    if (error) return fail('save', error.message)
  }
  if (prices.kept.length) {
    const { error } = await db.from('pricing_rule_suggestions').insert(
      prices.kept.map(({ evidence_quote, source_url, ...rule }) => ({ run_id: run.id, hotel_id: hotel.id, rule, evidence_quote, source_url })),
    )
    if (error) return fail('save', error.message)
  }

  const dropped = [...checked.dropped.map((d) => ({ key: d.key, reason: d.reason, quote: d.quote })), ...prices.dropped.map((d) => ({ key: 'pricing', reason: d.reason, quote: d.item.evidence_quote }))]
  await db
    .from('ai_extraction_runs')
    .update({
      status: 'succeeded',
      model: response.model,
      pages: crawl.pages.map((p) => ({ url: p.url, title: p.title, chars: p.text.length })),
      skipped: crawl.skipped,
      dropped,
      input_tokens: response.usage.inputTokens,
      output_tokens: response.usage.outputTokens,
      cost_usd: response.usage.costUsd,
      finished_at: new Date().toISOString(),
    })
    .eq('id', run.id)

  return {
    ok: true,
    runId: run.id,
    suggestions: checked.kept.length,
    prices: prices.kept.length,
    dropped: dropped.length,
    pages: crawl.pages.length,
    costUsd: response.usage.costUsd,
  }
}
