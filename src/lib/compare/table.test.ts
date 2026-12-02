import { describe, expect, it } from 'vitest'
import type { AttributeDefinition } from '@/lib/domain/types'
import { buildCompareTable, type CompareHotel } from './table'

const weights = (w: number) => ({ '0-2': w, '3-6': w, '7-12': 0, '13+': 0 })
const attrs: AttributeDefinition[] = [
  { key: 'kids_pool', categoryKey: 'water', label: 'Detský bazén', valueType: 'bool', normalizer: { type: 'bool' }, weights: weights(3), isPremium: false, isFilterable: true, isFreeFilter: false },
  { key: 'pool_temp', categoryKey: 'water', label: 'Teplota', valueType: 'number', unit: '°C', normalizer: { type: 'piecewise', points: [[26, 0], [32, 1]] }, weights: weights(2), isPremium: true, isFilterable: false, isFreeFilter: false },
  { key: 'teen_room', categoryKey: 'program', label: 'Herňa pre tínedžerov', valueType: 'bool', normalizer: { type: 'bool' }, weights: { '0-2': 0, '3-6': 0, '7-12': 0, '13+': 3 }, isPremium: true, isFilterable: false, isFreeFilter: false },
  { key: 'attraction', categoryKey: 'surroundings', label: 'Hlavné lákadlo', valueType: 'text', normalizer: { type: 'none' }, weights: weights(0), isPremium: false, isFilterable: false, isFreeFilter: false },
  { key: 'lift', categoryKey: 'access', label: 'Výťah', valueType: 'bool', normalizer: { type: 'bool' }, weights: weights(1), isPremium: false, isFilterable: false, isFreeFilter: false },
] as AttributeDefinition[]

const hotel = (slug: string, over: Partial<CompareHotel>): CompareHotel => ({
  slug,
  scores: { '0-2': { score: 80 }, '3-6': { score: 70 }, '7-12': { score: 60 }, '13+': { score: 50 } },
  priceFrom: 100,
  values: {},
  ...over,
})

const plain = (s: string) => s.replaceAll(' ', ' ')

describe('buildCompareTable', () => {
  const a = hotel('a', {
    scores: { '0-2': { score: 91 }, '3-6': { score: 88 }, '7-12': { score: 60 }, '13+': { score: null } },
    priceFrom: 129,
    values: { kids_pool: { value: true, detail: null }, pool_temp: { value: 32, detail: null }, teen_room: { value: false, detail: null }, attraction: { value: 'Tatry', detail: null }, lift: { value: true, detail: null } },
  })
  const b = hotel('b', {
    scores: { '0-2': { score: 72 }, '3-6': { score: 90 }, '7-12': { score: 60 }, '13+': { score: 40 } },
    priceFrom: 149,
    values: { kids_pool: { value: true, detail: null }, pool_temp: { value: 29, detail: null }, teen_room: { value: true, detail: null }, attraction: { value: 'Aquapark', detail: null }, lift: { value: null, detail: null } },
  })

  it('highlights the better score per band and the cheaper price', () => {
    const [index] = buildCompareTable([a, b], attrs, ['0-2', '3-6'])
    expect(index.key).toBe('index')
    expect(index.rows.map((r) => r.cells.map((c) => c.best))).toEqual([
      [true, false],
      [false, true],
      [true, false],
    ])
    expect(plain(index.rows[2].cells[0].text)).toBe('129 €')
  })

  it('shows "Málo údajov" for missing scores and never marks it best', () => {
    const [index] = buildCompareTable([a, b], attrs, ['13+'])
    expect(index.rows[0].cells).toEqual([
      { text: 'Málo údajov', best: false, unknown: true },
      { text: '40', best: false, unknown: false },
    ])
  })

  it('uses the family stay price when a stay is chosen', () => {
    const [index] = buildCompareTable([{ ...a, stayTotal: 471 }, { ...b, stayTotal: null }], attrs, ['0-2'], { nights: 3 })
    const price = index.rows.at(-1)!
    expect(plain(price.label)).toBe('Cena za 3 noci pre vašu rodinu')
    expect(price.cells.map((c) => [plain(c.text), c.best, c.unknown])).toEqual([
      ['471 €', false, false],
      ['Nevieme', false, true],
    ])
  })

  it('highlights parameters only when they matter for the family ages', () => {
    const sections = buildCompareTable([a, b], attrs, ['0-2'])
    const rows = Object.fromEntries(sections.flatMap((s) => s.rows).map((r) => [r.key, r]))
    expect(rows.pool_temp.cells.map((c) => c.best)).toEqual([true, false])
    // Same value everywhere: nothing to highlight, hidden by "Len rozdiely".
    expect(rows.kids_pool.same).toBe(true)
    expect(rows.kids_pool.cells.some((c) => c.best)).toBe(false)
    // Teen room does not matter for a baby.
    expect(rows.teen_room.cells.some((c) => c.best)).toBe(false)
    // Text attributes are never ranked.
    expect(rows.attraction.cells.some((c) => c.best)).toBe(false)
    expect(rows.attraction.same).toBe(false)
    // Unknown is shown honestly and not ranked.
    expect(rows.lift.cells).toEqual([
      { text: 'Áno', best: false, unknown: false },
      { text: 'Nevieme', best: false, unknown: true },
    ])
  })

  it('omits categories and parameters no compared hotel has', () => {
    const sections = buildCompareTable([hotel('x', {}), hotel('y', {})], attrs, ['0-2'])
    expect(sections.map((s) => s.key)).toEqual(['index'])
  })

  it('tolerates a value that does not fit the normalizer', () => {
    const odd = hotel('odd', { values: { pool_temp: { value: 'warm', detail: null } } })
    const sections = buildCompareTable([a, odd], attrs, ['0-2'])
    const temp = sections.flatMap((s) => s.rows).find((r) => r.key === 'pool_temp')!
    expect(temp.cells.some((c) => c.best)).toBe(false)
  })
})
