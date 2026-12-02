import type { ExtractionProvider, ExtractionRequest, ExtractionResponse } from './types'

// MOCK_AI=true: deterministic suggestions built from the fetched text, so the
// admin flow and tests run without an API key. It only "finds" a few simple
// phrases and always quotes the page verbatim, like a well-behaved model.

const PATTERNS: { key: string; re: RegExp; value: boolean }[] = [
  { key: 'pool', re: /[^.\n]{0,60}(?<!\p{L})bazén[^.\n]{0,60}/iu, value: true },
  { key: 'kids_pool', re: /[^.\n]{0,60}detsk\p{L}* bazén[^.\n]{0,60}/iu, value: true },
  { key: 'kids_menu', re: /[^.\n]{0,60}detsk\p{L}* menu[^.\n]{0,60}/iu, value: true },
  { key: 'family_room', re: /[^.\n]{0,60}rodinn\p{L}* (izb|apartm)\p{L}*[^.\n]{0,60}/iu, value: true },
]

export const mockProvider: ExtractionProvider = {
  model: 'mock',
  async extract(req: ExtractionRequest): Promise<ExtractionResponse> {
    const keys = new Set(req.attributes.map((a) => a.key))
    const attributes: ExtractionResponse['output']['attributes'] = []
    for (const p of PATTERNS) {
      if (!keys.has(p.key)) continue
      for (const page of req.pages) {
        const m = p.re.exec(page.text)
        if (m) {
          attributes.push({ key: p.key, value: p.value, detail: null, evidence_quote: m[0].trim(), source_url: page.url, confidence: 0.6 })
          break
        }
      }
    }
    return { model: 'mock', output: { attributes, pricing: [] }, usage: { inputTokens: 0, outputTokens: 0, costUsd: 0 }, durationMs: 0 }
  },
}
