'use client'

import { useState } from 'react'
import { sk } from '@/copy/sk'
import type { DayStats } from '@/lib/hotelier/stats'

// "Ako vás rodiny nachádzajú": three totals that switch the daily chart,
// and the same numbers as a weekly table (accessible alternative).

type Metric = 'views' | 'saves' | 'outbound'
const METRICS: Metric[] = ['views', 'saves', 'outbound']

function dayLabel(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${d}. ${m}.`
}

function niceMax(m: number): number {
  for (const step of [1, 2, 5, 10, 20, 25, 50, 100, 200, 500]) if (step * 3 >= m) return step * 3
  return Math.ceil(m / 300) * 300
}

const fmt = (n: number) => n.toLocaleString('sk-SK')

export function StatsCard({ series, totals, weeks }: { series: DayStats[]; totals: Omit<DayStats, 'day'>; weeks: (Omit<DayStats, 'day'> & { from: string; to: string })[] }) {
  const t = sk.hotelier
  const [metric, setMetric] = useState<Metric>('views')
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState<number | null>(null)

  const data = series.map((d) => d[metric])
  const peak = Math.max(0, ...data)
  const max = niceMax(peak)
  const last = Math.max(1, data.length - 1)
  const pts = data.map((v, i) => [(i / last) * 600, 200 - (v / max) * 200])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * last))
  const m = t.metrics[metric]

  return (
    <section className="hx-card" aria-labelledby="hxStatT">
      <h2 className="mx-h3" id="hxStatT">
        {t.findsTitle}
      </h2>
      <div className="hx-tiles" role="group" aria-label={t.chartPick}>
        {METRICS.map((k) => (
          <button
            key={k}
            className="hx-tile"
            type="button"
            aria-pressed={metric === k}
            onClick={() => {
              setMetric(k)
              setHover(null)
            }}
          >
            <b>{fmt(totals[k])}</b>
            <span>{t.metrics[k].label}</span>
          </button>
        ))}
      </div>
      {table ? (
        <div className="hx-tblwrap">
          <table className="hx-tbl">
            <thead>
              <tr>
                <th scope="col">{t.tableWeek}</th>
                {t.tableCols.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.from}>
                  <td>
                    {dayLabel(w.from)} – {dayLabel(w.to)}
                  </td>
                  <td>{fmt(w.views)}</td>
                  <td>{fmt(w.saves)}</td>
                  <td>{fmt(w.outbound)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="hx-chart" role="img" aria-label={t.chartAria(m.one, fmt(totals[metric]), series.length, peak)} onMouseLeave={() => setHover(null)}>
          <svg viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden="true">
            {[0, 1, 2, 3].map((k) => (
              <line key={k} className="hx-grid" x1="0" x2="600" y1={200 - (k / 3) * 200} y2={200 - (k / 3) * 200} />
            ))}
            <path className="hx-area" d={`${line}L600 200L0 200Z`} />
            <path className="hx-line" d={line} />
          </svg>
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className="hx-ylab" style={{ top: `${100 - (k / 3) * 100}%` }}>
              {Math.round((max / 3) * k)}
            </span>
          ))}
          {ticks.map((i) => (
            <span key={i} className="hx-xlab" style={{ left: `${(i / last) * 100}%` }}>
              {dayLabel(series[i].day)}
            </span>
          ))}
          {hover !== null ? (
            <>
              <span className="hx-cross" style={{ left: `${(hover / last) * 100}%` }} />
              <span className="hx-dot" style={{ left: `${(hover / last) * 100}%`, top: `${100 - (data[hover] / max) * 100}%` }} />
              <span className="hx-tip" style={{ left: `${(hover / last) * 100}%`, top: `${100 - (data[hover] / max) * 100}%` }}>
                {fmt(data[hover])} {m.one}
                <span>{dayLabel(series[hover].day)}</span>
              </span>
            </>
          ) : null}
          <div className="hx-hits">
            {data.map((_, i) => (
              <span key={series[i].day} onMouseEnter={() => setHover(i)} />
            ))}
          </div>
        </div>
      )}
      <button className="hx-linkbtn" type="button" onClick={() => setTable((v) => !v)}>
        {table ? t.asChart : t.asTable}
      </button>
      <p className="mx-small">{t.statsNote}</p>
    </section>
  )
}
