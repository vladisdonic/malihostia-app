import { describe, expect, it } from 'vitest'
import { declutter } from './ResultsMap'

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

describe('declutter', () => {
  it('keeps pins that are already far apart', () => {
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }]
    expect(declutter(pts)).toEqual(pts)
  })

  it('separates overlapping and identical pins to a tappable distance', () => {
    const out = declutter([{ x: 50, y: 50 }, { x: 52, y: 51 }, { x: 50, y: 50 }, { x: 60, y: 45 }])
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) expect(dist(out[i], out[j])).toBeGreaterThan(40)
    }
  })

  it('is deterministic', () => {
    const pts = [{ x: 10, y: 10 }, { x: 10, y: 10 }, { x: 12, y: 11 }]
    expect(declutter(pts)).toEqual(declutter(pts))
  })
})
