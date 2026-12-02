import 'server-only'
import OpenAI from 'openai'
import { zodTextFormat } from 'openai/helpers/zod'
import { describeAttributes, EXTRACTION_INSTRUCTIONS, extractionOutputSchema, pagesForPrompt } from '../extraction-schema'
import { costFor, type ExtractionProvider, type ExtractionRequest, type ExtractionResponse } from './types'

// OpenAI Responses API with a strict JSON schema derived from the attribute
// catalogue; the SDK parses and validates the output against the Zod schema.

export function openAiProvider(opts: { apiKey: string; model: string; reasoningEffort?: 'minimal' | 'low' | 'medium' | 'high' }): ExtractionProvider {
  const client = new OpenAI({ apiKey: opts.apiKey, timeout: 180_000, maxRetries: 2 })
  return {
    model: opts.model,
    async extract(req: ExtractionRequest): Promise<ExtractionResponse> {
      const started = Date.now()
      const response = await client.responses.parse({
        model: opts.model,
        instructions: EXTRACTION_INSTRUCTIONS,
        input: `Hotel: ${req.hotelName}\n\nParameters (key [category] label — type):\n${describeAttributes(req.attributes)}\n\nPages:\n\n${pagesForPrompt(req.pages)}`,
        text: { format: zodTextFormat(extractionOutputSchema(), 'hotel_facts') },
        reasoning: { effort: opts.reasoningEffort ?? 'low' },
        max_output_tokens: 32_000,
      })
      if (!response.output_parsed) throw new Error(`no parsed output (status ${response.status})`)
      const input = response.usage?.input_tokens ?? 0
      const output = response.usage?.output_tokens ?? 0
      return {
        model: opts.model,
        output: response.output_parsed,
        usage: { inputTokens: input, outputTokens: output, costUsd: costFor(opts.model, input, output) },
        durationMs: Date.now() - started,
      }
    },
  }
}
