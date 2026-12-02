'use client'

import { useActionState, useState, useTransition } from 'react'
import { sk } from '@/copy/sk'
import { previewWeights, saveWeights, type ImpactPreview } from '@/app/admin/actions'
import { AGE_BANDS, type AttributeDefinition } from '@/lib/domain/types'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

export function WeightsEditor({ attr }: { attr: AttributeDefinition }) {
  const t = sk.admin.methodology
  const [weights, setWeights] = useState<Record<string, string>>(() => Object.fromEntries(AGE_BANDS.map((b) => [b, String(attr.weights[b])])))
  const [normalizer, setNormalizer] = useState(() => JSON.stringify(attr.normalizer))
  const [preview, setPreview] = useState<ImpactPreview | null>(null)
  const [pending, start] = useTransition()
  const [state, action] = useActionState(saveWeights, initialActionState)

  const runPreview = () =>
    start(async () => {
      setPreview(await previewWeights({ key: attr.key, weights: Object.fromEntries(AGE_BANDS.map((b) => [b, Number(weights[b].replace(',', '.'))])), normalizer }))
    })

  return (
    <details className="adm-weights" data-key={attr.key}>
      <summary>
        <b>{attr.label}</b>{' '}
        <span className="mx-small">
          {AGE_BANDS.map((b) => `${sk.ageBands[b].label}: ${attr.weights[b]}`).join(' · ')}
        </span>
      </summary>
      <form action={action} className="adm-grid">
        <input type="hidden" name="key" value={attr.key} />
        {AGE_BANDS.map((b) => (
          <label key={b} className="adm-field">
            <span className="adm-label">
              {t.weights} {sk.ageBands[b].label}
            </span>
            <input className="adm-input" name={`w_${b}`} inputMode="decimal" value={weights[b]} onChange={(e) => setWeights((w) => ({ ...w, [b]: e.target.value }))} />
          </label>
        ))}
        <label className="adm-field is-wide">
          <span className="adm-label">{t.normalizer}</span>
          <textarea className="adm-input adm-mono" name="normalizer" rows={2} value={normalizer} onChange={(e) => setNormalizer(e.target.value)} />
        </label>
        <label className="adm-field is-wide">
          <span className="adm-label">{t.note}</span>
          <input className="adm-input" name="note" maxLength={500} />
        </label>
        <div className="adm-actions is-wide">
          <button type="button" className="mh-btn mh-btn-secondary mh-btn-sm" onClick={runPreview} disabled={pending} aria-busy={pending}>
            {t.preview}
          </button>
          <SubmitButton disabled={!preview?.ok}>{t.save}</SubmitButton>
          <ActionMessage state={state} />
        </div>
      </form>
      {preview && !preview.ok ? (
        <p className="adm-msg is-err" role="alert">
          {preview.message}
        </p>
      ) : null}
      {preview?.ok ? (
        <div className="adm-impact" data-testid="impact">
          <p className="mx-small">{t.changed(preview.changedHotels)}</p>
          <p className="adm-label">{t.impactTitle}</p>
          <div className="adm-tablewrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">{t.rank}</th>
                  <th scope="col">{sk.admin.hotels.columns.name}</th>
                  {AGE_BANDS.map((b) => (
                    <th key={b} scope="col">
                      {sk.ageBands[b].label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.id} className={r.maxDelta ? 'is-changed' : undefined}>
                    <td>
                      {r.rankAfter}
                      {r.rankAfter !== r.rankBefore ? <span className="mx-small"> ({r.rankBefore})</span> : null}
                    </td>
                    <td>{r.name}</td>
                    {AGE_BANDS.map((b) => (
                      <td key={b}>
                        {r.after[b] ?? '–'}
                        {r.after[b] !== r.before[b] ? <span className="mx-small"> ({r.before[b] ?? '–'})</span> : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </details>
  )
}
