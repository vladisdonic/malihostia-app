'use client'

import { useState } from 'react'
import { sk } from '@/copy/sk'
import { CATEGORY_WEIGHTS } from '@/lib/domain/methodology'
import { AGE_BANDS, CATEGORY_KEYS, type AgeBand, type CategoryKey } from '@/lib/domain/types'

const MAX = Math.max(...AGE_BANDS.flatMap((b) => Object.values(CATEGORY_WEIGHTS[b])))

export function WeightsChart() {
  const [band, setBand] = useState<AgeBand>('0-2')
  const [row, setRow] = useState<CategoryKey | null>(null)
  const [table, setTable] = useState(false)
  const token = sk.ageBands[band].token
  const note =
    row === null
      ? sk.method.weightsNote
      : sk.method.weightsRow(
          sk.categories[row],
          AGE_BANDS.map((b) => `${CATEGORY_WEIGHTS[b][row]} % pre ${sk.ageBands[b].label}`).join(', '),
        )

  return (
    <>
      {table ? (
        <table className="met-tbl">
          <caption className="mx-small pb-2 text-left">{sk.method.tableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{sk.method.category}</th>
              {AGE_BANDS.map((b) => (
                <th key={b} scope="col">
                  {sk.ageBands[b].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CATEGORY_KEYS.map((c) => (
              <tr key={c}>
                <th scope="row" style={{ font: '600 14px/20px var(--font-sans)', textTransform: 'none', letterSpacing: 0, color: 'var(--ink)' }}>
                  {sk.categories[c]}
                </th>
                {AGE_BANDS.map((b) => (
                  <td key={b}>{CATEGORY_WEIGHTS[b][c]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <div className="met-tabs" role="group" aria-label={sk.method.bandGroup}>
            {AGE_BANDS.map((b) => (
              <button key={b} type="button" className={`mh-band-${sk.ageBands[b].token}`} aria-pressed={band === b} onClick={() => setBand(b)}>
                <i aria-hidden="true" />
                {sk.ageBands[b].label}
              </button>
            ))}
          </div>
          <div
            className="met-w"
            role="img"
            aria-label={`Váhy kategórií pre ${sk.ageBands[band].label}: ${CATEGORY_KEYS.map((c) => `${sk.categories[c]} ${CATEGORY_WEIGHTS[band][c]} %`).join(', ')}.`}
          >
            {CATEGORY_KEYS.map((c) => (
              // Pointer-only highlight inside role="img"; keyboard users get the table view.
              <div key={c} className={`met-wrow${row === c ? ' is-on' : ''}`} onClick={() => setRow(c)} onMouseEnter={() => setRow(c)} aria-hidden="true">
                <span className="met-wname">{sk.categories[c]}</span>
                <span className={`met-wcell mh-band-${token}`}>
                  <span className="met-wtrack">
                    <span className="met-wbar" style={{ width: `${(CATEGORY_WEIGHTS[band][c] / MAX) * 100}%` }} />
                  </span>
                  <span className="met-wval">{CATEGORY_WEIGHTS[band][c]} %</span>
                </span>
              </div>
            ))}
          </div>
          <p className="met-note" aria-live="polite">
            {note}
          </p>
        </>
      )}
      <button className="met-linkbtn" type="button" onClick={() => setTable((t) => !t)}>
        {table ? sk.method.showChart : sk.method.showTable}
      </button>
    </>
  )
}
