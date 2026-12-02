import type { AgeBand } from '@/lib/domain/types'
import type { ScoresView } from '@/components/score/types'

export interface BestPick {
  slug: string
  name: string
  score: number
  scores: ScoresView
}

export interface MapRegion {
  slug: string
  name: string
  count: number
  /** Position on the 600 × 300 map, in percent. */
  left: number
  top: number
  best: Partial<Record<AgeBand, BestPick>>
}
