'use client'

import { useActionState, useState } from 'react'
import { sk } from '@/copy/sk'
import { approveEditedSuggestion, decideSuggestions } from '@/app/admin/actions'
import type { AdminSuggestion, AdminValue } from '@/lib/admin/queries'
import type { AttributeDefinition } from '@/lib/domain/types'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'
import { ValueInput } from './ValueInput'

function EditSuggestion({ hotelId, s, attr }: { hotelId: string; s: AdminSuggestion; attr: AttributeDefinition }) {
  const [state, action] = useActionState(approveEditedSuggestion, initialActionState)
  return (
    <details className="adm-edit">
      <summary className="mx-link">{sk.admin.suggestions.edit}</summary>
      <form action={action} className="adm-inline">
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="hotelId" value={hotelId} />
        <input type="hidden" name="key" value={s.key} />
        <ValueInput attr={attr} name="value" value={s.value} label={sk.admin.attributes.value} />
        <label className="adm-field">
          <span className="adm-label">{sk.admin.attributes.detail}</span>
          <input className="adm-input" name="detail" defaultValue={s.detail ?? ''} maxLength={160} />
        </label>
        <SubmitButton>{sk.admin.suggestions.approve}</SubmitButton>
      </form>
      <ActionMessage state={state} />
    </details>
  )
}

export function SuggestionsReview({
  hotelId,
  suggestions,
  attributes,
  values,
}: {
  hotelId: string
  suggestions: AdminSuggestion[]
  attributes: AttributeDefinition[]
  values: Record<string, AdminValue>
}) {
  const [state, action] = useActionState(decideSuggestions, initialActionState)
  // Track what the editor unticked, so new suggestions (after a run) start selected.
  // A suggestion that would overwrite the editors' own value starts unticked.
  const [unticked, setUnticked] = useState<Set<string>>(
    () => new Set(suggestions.filter((s) => values[s.key]?.source === 'editor' && values[s.key]?.value !== s.value).map((s) => s.id)),
  )
  const selected = new Set(suggestions.map((s) => s.id).filter((id) => !unticked.has(id)))
  const t = sk.admin.suggestions
  const byKey = new Map(attributes.map((a) => [a.key, a]))
  const toggle = (id: string) =>
    setUnticked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <section className="adm-card" aria-labelledby="adm-sugg" data-testid="suggestions">
      <h2 id="adm-sugg" className="mx-h3">
        {t.title} {suggestions.length ? `(${suggestions.length})` : ''}
      </h2>
      {!suggestions.length ? (
        <p className="mx-small">{t.empty}</p>
      ) : (
        <>
          <p className="mx-small">{t.approvedNote}</p>
          <form action={action} className="adm-actions">
            <input type="hidden" name="hotelId" value={hotelId} />
            {/* Hidden ids, not form-bound checkboxes: React resets the form after the action. */}
            {[...selected].map((id) => (
              <input key={id} type="hidden" name="ids" value={id} />
            ))}
            <label className="adm-check">
              <input
                type="checkbox"
                checked={selected.size === suggestions.length}
                onChange={(e) => setUnticked(e.target.checked ? new Set() : new Set(suggestions.map((s) => s.id)))}
              />
              {t.selectAll}
            </label>
            <SubmitButton name="decision" value="approve" disabled={!selected.size}>
              {t.approveSelected(selected.size)}
            </SubmitButton>
            <SubmitButton name="decision" value="reject" variant="ghost" disabled={!selected.size}>
              {t.rejectSelected(selected.size)}
            </SubmitButton>
            <ActionMessage state={state} />
          </form>
          <div className="adm-tablewrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">{t.selectAll}</span>
                  </th>
                  <th scope="col">{sk.admin.attributes.title}</th>
                  <th scope="col">{t.current}</th>
                  <th scope="col">{t.suggested}</th>
                  <th scope="col">{t.evidence}</th>
                </tr>
              </thead>
              <tbody>
                {suggestions.map((s) => {
                  const attr = byKey.get(s.key)
                  if (!attr) return null
                  const current = values[s.key]
                  const suggested = formatAttributeValue(attr, s.value, s.detail)
                  const now = current ? formatAttributeValue(attr, current.value, current.detail) : sk.values.unknown
                  const same = current?.value === s.value
                  const overwrites = current && current.value !== null && !same && (current.source === 'editor' || current.source === 'parents')
                  return (
                    <tr key={s.id}>
                      <td>
                        <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} aria-label={attr.label} />
                      </td>
                      <td>
                        <b>{attr.label}</b>
                        {attr.isPremium ? <span className="adm-tag">{sk.admin.attributes.premium}</span> : null}
                        <span className="adm-tag">{t.origin[s.origin]}</span>
                      </td>
                      <td className="mx-small">{now}</td>
                      <td>
                        <b>{suggested}</b>
                        {same ? <span className="adm-tag is-ok">{t.same}</span> : null}
                        {overwrites ? <span className="adm-tag">{t.overwrites(sk.admin.attributes.sources[current.source])}</span> : null}
                        {s.confidence !== null ? <span className="mx-small block">{t.confidence(s.confidence)}</span> : null}
                        <EditSuggestion hotelId={hotelId} s={s} attr={attr} />
                      </td>
                      <td className="adm-quote">
                        „{s.evidenceQuote}“
                        {s.sourceUrl ? (
                          <a className="mx-link block" href={s.sourceUrl} target="_blank" rel="noreferrer">
                            {new URL(s.sourceUrl).pathname || '/'}
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
