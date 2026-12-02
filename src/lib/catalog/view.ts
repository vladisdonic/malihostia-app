import type { AgeBand } from '@/lib/domain/types'
import type { ScoresView } from '@/components/score/types'
import { placeText } from '@/lib/format/sk'
import type { HotelScores, HotelSummary } from './queries'

export function toScoresView(scores: HotelScores): ScoresView {
  const out: ScoresView = {}
  for (const band of Object.keys(scores) as AgeBand[]) {
    out[band] = { score: scores[band].score, cappedBy: scores[band].cappedBy[0] ?? null }
  }
  return out
}

export function hotelPlace(h: Pick<HotelSummary, 'city' | 'stars' | 'propertyType'>): string {
  return placeText(h.city, h.stars, h.propertyType)
}

/** Photo stand-in until real photography exists: pool hotels get the pool scene. */
export function hotelScene(h: Pick<HotelSummary, 'freeValues'>): 'bazen' | 'tatry' {
  return h.freeValues.pool === true || h.freeValues.kids_pool === true ? 'bazen' : 'tatry'
}

/** Map lat/lng onto the stylised 600 × 300 Slovakia outline (percent). */
export function mapPosition(lat: number, lng: number): { left: number; top: number } {
  const x = 30 + ((lng - 16.83) / (22.57 - 16.83)) * 562
  const y = 22 + ((49.61 - lat) / (49.61 - 47.73)) * 264
  return { left: (x / 600) * 100, top: (y / 300) * 100 }
}
