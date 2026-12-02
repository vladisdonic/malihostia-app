import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
const state = vi.hoisted(() => ({ data: null as unknown, error: null as null | { code: string; message: string } }))
vi.mock('@/lib/supabase/public', () => ({ createPublicClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => state }) }) }) }) }))
vi.mock('@/lib/sentry/capture-error', () => ({ captureError: vi.fn() }))
import { landingContent } from './content'

const fallback = { intro: 'Predvolený verejný obsah.', faq: [{ question: 'Otázka?', answer: 'Predvolená verejná odpoveď.' }] }
describe('landing content rollout compatibility', () => {
  it('uses public defaults when the additive table has not been deployed', async () => {
    for (const code of ['PGRST205', '42P01']) {
      state.error = { code, message: 'table missing' }
      expect(await landingContent('/region/liptov', fallback)).toEqual(fallback)
    }
  })
  it('does not mask permissions or database outages as absent editorial content', async () => {
    state.error = { code: '42501', message: 'permission denied' }
    await expect(landingContent('/region/liptov', fallback)).rejects.toThrow('permission denied')
  })
  it('validates editorial rows and uses only the expected shape', async () => {
    state.error = null
    state.data = { path: '/region/liptov', intro: 'Nový úvod redakcie pre región.', faq: fallback.faq }
    expect((await landingContent('/region/liptov', fallback)).intro).toBe('Nový úvod redakcie pre región.')
    state.data = { path: '/region/liptov', intro: 'broken', faq: {} }
    expect(await landingContent('/region/liptov', fallback)).toEqual(fallback)
  })
})
