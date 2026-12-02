import 'server-only'
import { requireValue } from '@/lib/env'
import { serverEnv } from '@/lib/env.server'
import { anthropicProvider } from './anthropic'
import { mockProvider } from './mock'
import { openAiProvider } from './openai'
import type { ExtractionProvider } from './types'

/** Provider for a model id: claude-* → Anthropic, otherwise OpenAI; MOCK_AI wins. */
export function extractionProvider(model = serverEnv().EXTRACTION_MODEL): ExtractionProvider {
  const env = serverEnv()
  if (env.MOCK_AI) return mockProvider
  if (model.startsWith('claude-')) {
    // Haiku 4.5 does not take `effort`; newer Claude models run at low effort like the OpenAI ones.
    return anthropicProvider({ apiKey: requireValue(env.ANTHROPIC_API_KEY, 'ANTHROPIC_API_KEY'), model, effort: model.startsWith('claude-haiku') ? undefined : 'low' })
  }
  return openAiProvider({ apiKey: requireValue(env.OPENAI_API_KEY, 'OPENAI_API_KEY'), model })
}
