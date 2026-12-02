import { sk } from '@/copy/sk'
import { AGE_BANDS, type AgeBand } from '@/lib/domain/types'
import { cn } from '@/lib/utils/cn'
import type { ScoresView } from './types'

/** Four mini bars (one per band) — reused by the badge, map pins and lists. */
export function BandBars({ scores }: { scores: ScoresView }) {
  return (
    <svg className="mh-badge-bars" viewBox="0 0 25 22" width="25" height="22" aria-hidden="true">
      {AGE_BANDS.map((band, i) => {
        const v = scores[band]?.score ?? null
        const h = v === null ? 3 : Math.max(4, Math.round((v / 100) * 22))
        const cls = v === null ? 'mh-f-nezname' : `mh-f-${sk.ageBands[band].token}`
        return <rect key={band} className={cls} x={i * 7} y={22 - h} width="4" height={h} rx="2" />
      })}
    </svg>
  )
}

/** Small Zárubňa on photos. Always on strong glass. */
export function ZarubnaBadge({ scores, band, className }: { scores: ScoresView; band: AgeBand; className?: string }) {
  const score = scores[band]?.score ?? null
  const label = sk.ageBands[band].label
  const aria = score === null ? 'Detský index: málo údajov' : `Detský index ${score} pre deti ${label} rokov`
  return (
    <span className={cn('mh-badge mh-glass mh-glass-strong', className)} role="img" aria-label={aria}>
      <BandBars scores={scores} />
      {score === null ? (
        <span className="mh-badge-low">{sk.zarubna.lowData}</span>
      ) : (
        <>
          <span className="mh-badge-num">{score}</span>
          <span className="mh-badge-lbl">
            pre
            <br />
            {label}
          </span>
        </>
      )}
    </span>
  )
}
