import { sk } from '@/copy/sk'
import { AGE_BANDS } from '@/lib/domain/types'
import type { HotelSummary } from './queries'

/**
 * "Pre koho je / nie je" derived only from verified data we have (scores,
 * editorial highlights and warning) — never invented.
 */
export function whoFor(h: Pick<HotelSummary, 'scores' | 'highlights' | 'warning'>): { yes: string[]; no: string[] } {
  const yes: string[] = AGE_BANDS.filter((b) => (h.scores[b].score ?? 0) >= 70).map((b) => sk.detail.whoBand[b])
  const no: string[] = AGE_BANDS.filter((b) => {
    const s = h.scores[b].score
    return s !== null && s < 50
  }).map((b) => sk.detail.whoBandNo[b])
  if (h.warning) no.push(h.warning)
  return { yes: [...yes, ...h.highlights].slice(0, 5), no: no.length ? no : [sk.detail.whoNothingNo] }
}
