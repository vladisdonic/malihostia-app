import type { AttributeDefinition } from '@/lib/domain/types'
import type { ExtractionOutput } from '../extraction-schema'

export interface ExtractionRequest {
  hotelName: string
  pages: { url: string; title: string; text: string }[]
  attributes: AttributeDefinition[]
}

export interface ExtractionUsage {
  inputTokens: number
  outputTokens: number
  /** Estimated USD cost from the model's list price, when known. */
  costUsd: number | null
}

export interface ExtractionResponse {
  model: string
  output: ExtractionOutput
  usage: ExtractionUsage
  durationMs: number
}

export interface ExtractionProvider {
  readonly model: string
  extract(req: ExtractionRequest): Promise<ExtractionResponse>
}

/** USD per 1M tokens [input, output]; list prices as of 2026-09. */
export const MODEL_PRICES: Record<string, [number, number]> = {
  'gpt-6-luna': [0.1, 0.5],
  'gpt-6-sol': [2, 10],
  'claude-haiku-4-5': [1, 5],
  'claude-sonnet-5': [2, 10],
}

export function costFor(model: string, input: number, output: number): number | null {
  const p = MODEL_PRICES[model]
  return p ? (input * p[0] + output * p[1]) / 1_000_000 : null
}
