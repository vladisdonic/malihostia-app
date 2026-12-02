import { sk } from '@/copy/sk'
import { verdictFor } from '@/lib/domain/methodology'
import type { AgeBand } from '@/lib/domain/types'

/** "Raj pre bábätká", "Veľmi vhodné", "Málo údajov"… */
export function verdictText(score: number | null, band: AgeBand): string {
  const v = verdictFor(score)
  return v === 'paradise' ? `${sk.verdict.paradise} ${sk.ageBands[band].forPlural}` : sk.verdict[v]
}
