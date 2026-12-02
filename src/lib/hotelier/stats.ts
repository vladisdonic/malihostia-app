import type { AgeBand } from '@/lib/domain/types'

// Hotelier dashboard numbers: daily series (zero-filled), totals, weekly
// table and the Detský index compared with the region's median.

export interface DayStats {
  day: string
  views: number
  saves: number
  outbound: number
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** Days from `from` to `to` inclusive, missing days as zeros. */
export function fillDays(rows: readonly DayStats[], from: string, to: string): DayStats[] {
  const byDay = new Map(rows.map((r) => [r.day, r]))
  const out: DayStats[] = []
  for (let d = new Date(`${from}T00:00:00Z`); iso(d) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
    const day = iso(d)
    out.push(byDay.get(day) ?? { day, views: 0, saves: 0, outbound: 0 })
  }
  return out
}

export function windowStart(today: string, days: number): string {
  const d = new Date(`${today}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - (days - 1))
  return iso(d)
}

export function totals(days: readonly DayStats[]): Omit<DayStats, 'day'> {
  return days.reduce((t, d) => ({ views: t.views + d.views, saves: t.saves + d.saves, outbound: t.outbound + d.outbound }), { views: 0, saves: 0, outbound: 0 })
}

/** Consecutive 7-day buckets ending with the last day (newest first). */
export function weeks(days: readonly DayStats[]): (Omit<DayStats, 'day'> & { from: string; to: string })[] {
  const out: (Omit<DayStats, 'day'> & { from: string; to: string })[] = []
  for (let end = days.length; end > 0; end -= 7) {
    const slice = days.slice(Math.max(0, end - 7), end)
    out.push({ ...totals(slice), from: slice[0].day, to: slice[slice.length - 1].day })
  }
  return out
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

export interface BandComparison {
  band: AgeBand
  score: number | null
  median: number | null
  diff: number | null
  peers: number
}

export function compareWithRegion(own: Record<AgeBand, number | null>, region: readonly Record<AgeBand, number | null>[], bands: readonly AgeBand[]): BandComparison[] {
  return bands.map((band) => {
    const values = region.map((r) => r[band]).filter((v): v is number => v !== null)
    const m = median(values)
    const score = own[band]
    return { band, score, median: m, diff: score !== null && m !== null ? score - m : null, peers: values.length }
  })
}
