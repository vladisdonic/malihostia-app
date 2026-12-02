import type { CandidateInput } from './osm-normalize'

export type ImportCandidateStatus = 'new' | 'created' | 'linked' | 'rejected'

/** A normalized candidate placed into a district / municipality / region. */
export type ResolvedCandidate = CandidateInput & {
  district: string | null
  regionId: string | null
}

export type StoredCandidate = ResolvedCandidate & {
  id: string
  status: ImportCandidateStatus
  goneAt: string | null
}

export type ImportPlan = {
  insert: ResolvedCandidate[]
  /** New (undecided) candidates whose OSM data changed. */
  update: { id: string; input: ResolvedCandidate }[]
  /** Seen again without data changes, or already decided by an editor: bump last_seen_at, clear gone_at. */
  touch: string[]
  /** No longer in OSM: set gone_at. */
  gone: string[]
  stats: { inserted: number; updated: number; unchanged: number; decided: number; gone: number }
}

function stableJson(value: Record<string, string>): string {
  return JSON.stringify(Object.keys(value).sort().map((k) => [k, value[k]]))
}

const COMPARED_FIELDS = [
  'name',
  'propertyType',
  'stars',
  'city',
  'address',
  'lat',
  'lng',
  'website',
  'websiteDomain',
  'phone',
  'email',
  'district',
  'regionId',
] as const satisfies readonly (keyof ResolvedCandidate)[]

export function candidateChanged(stored: StoredCandidate, fetched: ResolvedCandidate): boolean {
  if (COMPARED_FIELDS.some((f) => stored[f] !== fetched[f])) return true
  return stableJson(stored.rawTags) !== stableJson(fetched.rawTags)
}

/**
 * Diff between a fresh OSM fetch and what is stored for the same scope.
 * Editor decisions (created / linked / rejected) are never overwritten.
 */
export function planImport(fetched: ResolvedCandidate[], stored: StoredCandidate[]): ImportPlan {
  const byRef = new Map(stored.map((s) => [s.sourceRef, s]))
  const seen = new Set<string>()
  const plan: ImportPlan = {
    insert: [],
    update: [],
    touch: [],
    gone: [],
    stats: { inserted: 0, updated: 0, unchanged: 0, decided: 0, gone: 0 },
  }

  for (const candidate of fetched) {
    if (seen.has(candidate.sourceRef)) continue
    seen.add(candidate.sourceRef)
    const existing = byRef.get(candidate.sourceRef)
    if (!existing) {
      plan.insert.push(candidate)
      plan.stats.inserted++
    } else if (existing.status !== 'new') {
      plan.touch.push(existing.id)
      plan.stats.decided++
    } else if (candidateChanged(existing, candidate)) {
      plan.update.push({ id: existing.id, input: candidate })
      plan.stats.updated++
    } else {
      plan.touch.push(existing.id)
      plan.stats.unchanged++
    }
  }

  for (const s of stored) {
    if (!seen.has(s.sourceRef) && s.goneAt === null) {
      plan.gone.push(s.id)
      plan.stats.gone++
    }
  }
  return plan
}
