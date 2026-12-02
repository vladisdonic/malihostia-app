import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { describeAttributes, EXTRACTION_INSTRUCTIONS, extractionOutputSchema, pagesForPrompt } from '../extraction-schema'
import { costFor, type ExtractionProvider, type ExtractionRequest, type ExtractionResponse } from './types'

// Anthropic Messages API with structured outputs (JSON schema derived from
// the attribute catalogue); the SDK validates the output against the schema.

export function anthropicProvider(opts: { apiKey: string; model: string; effort?: 'low' | 'medium' | 'high' }): ExtractionProvider {
  const client = new Anthropic({ apiKey: opts.apiKey, timeout: 180_000, maxRetries: 2 })
  return {
    model: opts.model,
    async extract(req: ExtractionRequest): Promise<ExtractionResponse> {
      const started = Date.now()
      const response = await client.messages.parse({
        model: opts.model,
        max_tokens: 16_000,
        system: EXTRACTION_INSTRUCTIONS,
        messages: [
          {
            role: 'user',
            content: `Hotel: ${req.hotelName}\n\nParameters (key [category] label — type):\n${describeAttributes(req.attributes)}\n\nPages:\n\n${pagesForPrompt(req.pages)}`,
          },
        ],
        output_config: { format: zodOutputFormat(extractionOutputSchema()), ...(opts.effort ? { effort: opts.effort } : {}) },
      })
      if (response.stop_reason === 'refusal') throw new Error('model refused')
      if (response.stop_reason === 'max_tokens') throw new Error('output truncated (max_tokens)')
      if (!response.parsed_output) throw new Error(`no parsed output (stop ${response.stop_reason})`)
      const input = response.usage.input_tokens
      const output = response.usage.output_tokens
      return {
        model: opts.model,
        output: response.parsed_output,
        usage: { inputTokens: input, outputTokens: output, costUsd: costFor(opts.model, input, output) },
        durationMs: Date.now() - started,
      }
    },
  }
}
