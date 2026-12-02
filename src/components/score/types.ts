import type { AgeBand } from '@/lib/domain/types'

export interface BandScoreView {
  score: number | null
  /** Dealbreaker reason shown instead of the verdict, e.g. "Neoplotený bazén". */
  cappedBy?: string | null
}

export type ScoresView = Partial<Record<AgeBand, BandScoreView>>
