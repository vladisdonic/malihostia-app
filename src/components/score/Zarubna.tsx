import { useId } from 'react'
import { sk } from '@/copy/sk'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { verdictText } from '@/lib/format/verdict'
import { cn } from '@/lib/utils/cn'
import type { ScoresView } from './types'

// Detský index as pencil ticks on a door frame (design system "Zárubňa").
// Bottom to top: 0–2, 3–6, 7–12, 13+. Tick length follows the score; a low-data
// band gets a dashed tick and never a number.

const ROW_Y: Record<AgeBand, number> = { '13+': 56, '7-12': 116, '3-6': 176, '0-2': 236 }
const TOP_DOWN: AgeBand[] = ['13+', '7-12', '3-6', '0-2']

export interface ZarubnaProps {
  scores: ScoresView
  /** Age bands of the current family; others are dimmed. Empty = all equal. */
  active?: readonly AgeBand[]
  /** Draw-on animation (always off under prefers-reduced-motion). */
  animate?: boolean
  /** Accessible name prefix, e.g. the hotel name. */
  label?: string
  /** Suffix for highlighted bands; defaults to " · vaše deti". */
  activeSuffix?: string
  /** "family": no scores, only band names with the family's bands ticked. */
  mode?: 'scores' | 'family'
  className?: string
}

export function Zarubna({
  scores,
  active = [],
  animate = true,
  label,
  activeSuffix = sk.zarubna.yourKids,
  mode = 'scores',
  className,
}: ZarubnaProps) {
  const filterId = `mh-pencil-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const aria: string[] = []

  const rows = TOP_DOWN.map((band, i) => {
    const b = sk.ageBands[band]
    const y = ROW_Y[band]
    const entry = scores[band]
    const score = entry?.score ?? null
    const cappedBy = entry?.cappedBy ?? null
    const isActive = active.length === 0 || active.includes(band)
    const delay = { animationDelay: `${120 + (3 - i) * 110}ms` }
    const you = isActive && active.length > 0 && activeSuffix ? <tspan className="mh-z-you">{activeSuffix}</tspan> : null

    if (mode === 'family') {
      aria.push(`${b.label}: ${b.name}${isActive && active.length ? ', vaše deti' : ''}`)
      const x2 = 250
      return (
        <g key={band} className={cn('mh-z-row', !isActive && 'mh-z-dim')}>
          <text className="mh-z-age" x="40" y={y - 10} textAnchor="middle">
            {b.label}
          </text>
          {isActive && active.length ? (
            <path
              className={`mh-z-tick mh-z-${b.token}`}
              d={`M14 ${y + 0.6}Q${Math.round((14 + x2) / 2)} ${y - 1.6} ${x2} ${y + 0.4}`}
              pathLength={1}
              filter={`url(#${filterId})`}
              style={delay}
            />
          ) : null}
          <text className="mh-z-verdict" x="72" y={y + 26} style={delay}>
            {b.name}
            {you}
          </text>
        </g>
      )
    }

    if (score === null) {
      aria.push(`${b.label}: málo údajov`)
      return (
        <g key={band} className={cn('mh-z-row', !isActive && 'mh-z-dim')}>
          <text className="mh-z-age" x="40" y={y - 10} textAnchor="middle">
            {b.label}
          </text>
          <path className="mh-z-unknown" d={`M14 ${y}H132`} />
          <text className="mh-z-low" x="144" y={y + 5}>
            {sk.zarubna.lowData}
          </text>
          <text className="mh-z-verdict" x="72" y={y + 26} style={delay}>
            {sk.zarubna.lowDataHint}
          </text>
        </g>
      )
    }

    const x2 = Math.round(70 + (score / 100) * 190)
    const mid = Math.round((14 + x2) / 2)
    const d = `M14 ${y + 0.6}Q${mid} ${y - 1.6} ${x2} ${y + 0.4}`
    const ghost = `M18 ${y - 1.4}Q${mid + 6} ${y - 2.8} ${x2 - 6} ${y - 1}`
    const verdict = verdictText(score, band)
    aria.push(`${b.label}: ${score}, ${cappedBy ? `zastropené, ${cappedBy}` : verdict.toLowerCase()}`)

    return (
      <g key={band} className={cn('mh-z-row', !isActive && 'mh-z-dim')}>
        <text className="mh-z-age" x="40" y={y - 10} textAnchor="middle">
          {b.label}
        </text>
        <path
          className={`mh-z-tick mh-z-${b.token}`}
          d={d}
          pathLength={1}
          filter={`url(#${filterId})`}
          style={delay}
        />
        <path className={`mh-z-tick mh-z-ghost mh-z-${b.token}`} d={ghost} pathLength={1} style={delay} />
        <text className="mh-z-num" x={x2 + 12} y={y + 9} style={delay}>
          {score}
        </text>
        <text className="mh-z-verdict" x="72" y={y + 26} style={delay}>
          {cappedBy ? (
            <tspan className="mh-z-cap">
              {sk.zarubna.capped}
              {cappedBy}
            </tspan>
          ) : (
            verdict
          )}
          {you}
        </text>
      </g>
    )
  })

  const ariaLabel = `${sk.zarubna.title}${label ? ` ${label}` : ''}. ${aria.join('; ')}.`

  return (
    <svg
      className={cn('mh-z', animate && 'mh-z-anim', className)}
      viewBox="0 0 360 272"
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <filter id={filterId} filterUnits="userSpaceOnUse" x="0" y="0" width="360" height="272">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
        </filter>
      </defs>
      <rect className="mh-z-lath" x="20" y="0" width="40" height="272" rx="3" />
      <path
        className="mh-z-grain"
        d="M29 0c-2 60 3 110 0 170s2 80 0 102M44 0c2 50-2 100 1 150s-3 90-1 122M53 0c-1 40 2 80 0 130s1 100 0 142"
      />
      {rows}
    </svg>
  )
}

export { AGE_BANDS }
