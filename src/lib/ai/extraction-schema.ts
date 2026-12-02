import * as z from 'zod'
import type { AttributeDefinition } from '@/lib/domain/types'

// What the extraction model returns (brief §14): only parameters the pages
// state explicitly, each with a verbatim evidence quote and its page URL.
// Everything not returned stays "unknown".

// `key` is a plain string on purpose: one unknown key must not fail the whole
// response; validateSuggestions drops it as `unknown_attribute`.
export function extractionOutputSchema() {
  const attribute = z.object({
    key: z.string(),
    value: z.union([z.boolean(), z.number(), z.string()]),
    detail: z.string().nullable(),
    evidence_quote: z.string(),
    source_url: z.string(),
    confidence: z.number(),
  })
  const childRule = z.object({
    age_from: z.number(),
    age_to: z.number(),
    bed: z.enum(['existing', 'extra', 'cot']),
    type: z.enum(['free', 'percent', 'fixed']),
    value: z.number(),
  })
  const pricing = z.object({
    season_from: z.string().nullable(),
    season_to: z.string().nullable(),
    room_type: z.string(),
    base_price_2_adults_night: z.number(),
    board: z.enum(['none', 'breakfast', 'half', 'full', 'all_inclusive']),
    extra_adult_price: z.number().nullable(),
    child_rules: z.array(childRule),
    local_tax_per_adult_night: z.number().nullable(),
    min_nights: z.number().nullable(),
    evidence_quote: z.string(),
    source_url: z.string(),
  })
  return z.object({ attributes: z.array(attribute), pricing: z.array(pricing) })
}

export type ExtractionOutput = z.infer<ReturnType<typeof extractionOutputSchema>>
export type ExtractedAttribute = ExtractionOutput['attributes'][number]
export type ExtractedPricing = ExtractionOutput['pricing'][number]

export const EXTRACTION_INSTRUCTIONS = `You extract facts about one family hotel from its own website for a Slovak hotel catalogue ("Malí hostia"). Parents rely on these facts, and an editor reviews every suggestion before anything is published.

Rules:
- Report a parameter only when the pages state it explicitly. Never infer from general knowledge, from what hotels usually offer, from photos, from the hotel's name or from vague marketing ("ideálne pre rodiny" is not evidence of any specific facility). If you are unsure, leave the parameter out: omitted parameters stay "unknown", which is fine.
- Report false for a yes/no parameter only when a page explicitly says the thing is not available.
- evidence_quote: copy a short contiguous passage (ideally under 200 characters) verbatim from the page text, with the same words and diacritics, that states the fact. Do not translate, shorten with "...", or paraphrase. A program checks that the quote occurs on the page and discards any suggestion whose quote it cannot find.
- source_url: the exact URL (as listed) of the page that contains the quote.
- value: bool parameters → true/false; number parameters → a number in the parameter's unit (e.g. minutes, metres, °C, €); enum parameters → one of the listed option values (the value, not the label); text parameters → a short Slovak text. For numbers the quote must contain the number.
- detail: optional short Slovak note taken from the quote that makes the value more useful ("na požiadanie", "2 spálne, 38 m²"), or null.
- confidence: 0–1, how clearly the quote states exactly this value.
- pricing: only prices listed explicitly on the pages (e.g. a price list). One entry per room type, board and season. Prices in EUR per night for the whole room with two adults. Child rules only when the page states them. Dates as YYYY-MM-DD or null when not stated. Omit anything not explicit.`

export function describeAttributes(attributes: readonly AttributeDefinition[]): string {
  return attributes
    .map((a) => {
      const type =
        a.valueType === 'enum'
          ? `enum: ${(a.enumOptions ?? []).map((o) => `${o.value} (${o.label})`).join(', ')}`
          : a.valueType === 'number'
            ? `number${a.unit ? ` in ${a.unit}` : ''}`
            : a.valueType
      return `- ${a.key} [${a.categoryKey}] ${a.label} — ${type}${a.helpText ? `. ${a.helpText}` : ''}`
    })
    .join('\n')
}

export function pagesForPrompt(pages: readonly { url: string; title: string; text: string }[]): string {
  return pages.map((p, i) => `<page index="${i + 1}" url="${p.url}" title="${p.title.replace(/"/g, "'")}">\n${p.text}\n</page>`).join('\n\n')
}
