import { sk } from '@/copy/sk'
import { normalizeValue } from '@/lib/domain/attributes'
import { CATEGORY_KEYS, type AgeBand, type AttributeDefinition, type AttributeValue, type CategoryKey } from '@/lib/domain/types'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import { formatEur, nightsText } from '@/lib/format/sk'

// Side-by-side comparison (Porovnanie prototype). Pure: the page loads the
// data (Premium, RLS) and this decides texts and the "better for your kids"
// highlight, which uses the same normalizers and band weights as the index.

export interface CompareValue {
  value: AttributeValue | null
  detail: string | null
}

export interface CompareHotel {
  slug: string
  scores: Record<AgeBand, { score: number | null }>
  priceFrom: number | null
  values: Record<string, CompareValue>
  /** Family price for the chosen stay: number, null = cannot estimate, undefined = no stay chosen. */
  stayTotal?: number | null
}

export interface CompareCell {
  text: string
  best: boolean
  unknown: boolean
}

export interface CompareRow {
  key: string
  label: string
  cells: CompareCell[]
  /** Every hotel shows the same text (hidden by "Len rozdiely"). */
  same: boolean
}

export interface CompareSection {
  key: 'index' | CategoryKey
  rows: CompareRow[]
}

type Scored = { text: string; score: number | null; unknown?: boolean }

function row(key: string, label: string, items: Scored[], better: 'high' | 'low' | 'none'): CompareRow {
  const known = items.map((i) => i.score).filter((s): s is number => s !== null)
  const target = better === 'high' ? Math.max(...known) : Math.min(...known)
  const highlight = better !== 'none' && known.length >= 2 && known.some((s) => s !== known[0])
  const cells = items.map((i) => ({ text: i.text, best: highlight && i.score === target, unknown: i.unknown === true }))
  return { key, label, cells, same: cells.every((c) => c.text === cells[0].text) }
}

function relevantFor(a: AttributeDefinition, bands: readonly AgeBand[]): boolean {
  return a.normalizer.type !== 'none' && bands.some((b) => a.weights[b] > 0)
}

export function buildCompareTable(
  hotels: readonly CompareHotel[],
  attributes: readonly AttributeDefinition[],
  bands: readonly AgeBand[],
  stay?: { nights: number },
): CompareSection[] {
  const index: CompareRow[] = bands.map((b) =>
    row(
      `score-${b}`,
      sk.compare.scoreRow(sk.ageBands[b].label),
      hotels.map((h) => {
        const s = h.scores[b].score
        return s === null ? { text: sk.zarubna.lowData, score: null, unknown: true } : { text: String(s), score: s }
      }),
      'high',
    ),
  )
  index.push(
    stay
      ? row(
          'price-stay',
          sk.compare.stayPriceRow(nightsText(stay.nights)),
          hotels.map((h) =>
            typeof h.stayTotal === 'number' ? { text: formatEur(h.stayTotal), score: h.stayTotal } : { text: sk.values.unknown, score: null, unknown: true },
          ),
          'low',
        )
      : row(
          'price-from',
          sk.compare.priceFromRow,
          hotels.map((h) => (h.priceFrom !== null ? { text: formatEur(h.priceFrom), score: h.priceFrom } : { text: sk.values.unknown, score: null, unknown: true })),
          'low',
        ),
  )

  const sections: CompareSection[] = [{ key: 'index', rows: index }]
  for (const category of CATEGORY_KEYS) {
    const rows = attributes
      .filter((a) => a.categoryKey === category && hotels.some((h) => h.values[a.key] !== undefined))
      .map((a) =>
        row(
          a.key,
          a.label,
          hotels.map((h) => {
            const v = h.values[a.key]
            if (!v || v.value === null) return { text: sk.values.unknown, score: null, unknown: true }
            let score: number | null = null
            try {
              score = normalizeValue(a.normalizer, v.value)
            } catch {
              score = null
            }
            return { text: formatAttributeValue(a, v.value, v.detail), score }
          }),
          relevantFor(a, bands) ? 'high' : 'none',
        ),
      )
    if (rows.length) sections.push({ key: category, rows })
  }
  return sections
}
