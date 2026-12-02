'use client'

import { useActionState, useState } from 'react'
import { sk } from '@/copy/sk'
import { decideSurroundings } from '@/app/admin/okolie/actions'
import type { SurroundingsRow } from '@/lib/admin/surroundings-queries'
import { formatAttributeValue } from '@/lib/format/attribute-value'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

const t = sk.admin.surroundings

export function SurroundingsReview({ rows }: { rows: SurroundingsRow[] }) {
  const [state, action] = useActionState(decideSurroundings, initialActionState)
  // Everything starts selected: the editor unticks what looks wrong.
  const [unselected, setUnselected] = useState<Set<string>>(() => new Set())
  const chosen = rows.filter((r) => !unselected.has(r.id))
  const toggle = (id: string) =>
    setUnselected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <>
      <form action={action} className="adm-actions">
        {/* Hidden ids, not form-bound checkboxes: React resets the form after the action. */}
        {chosen.map((r) => (
          <input key={r.id} type="hidden" name="ids" value={r.id} />
        ))}
        {rows.length ? (
          <label className="adm-check">
            <input type="checkbox" checked={chosen.length === rows.length} onChange={(e) => setUnselected(e.target.checked ? new Set() : new Set(rows.map((r) => r.id)))} />
            {t.selectAll}
          </label>
        ) : null}
        <SubmitButton name="decision" value="approve" disabled={!chosen.length}>
          {t.approveSelected(chosen.length)}
        </SubmitButton>
        <SubmitButton name="decision" value="reject" variant="ghost" disabled={!chosen.length}>
          {t.rejectSelected(chosen.length)}
        </SubmitButton>
        <ActionMessage state={state} />
      </form>
      {rows.length ? (
        <div className="adm-tablewrap">
          <table className="adm-table" data-testid="surroundings">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">{t.selectAll}</span>
                </th>
                <th scope="col">{t.columns.hotel}</th>
                <th scope="col">{t.columns.parameter}</th>
                <th scope="col">{t.columns.value}</th>
                <th scope="col">{t.columns.evidence}</th>
                <th scope="col">{t.columns.current}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-testid="surroundings-row">
                  <td>
                    <input
                      type="checkbox"
                      checked={!unselected.has(r.id)}
                      onChange={() => toggle(r.id)}
                      aria-label={t.select(r.hotelName, r.attribute.label)}
                    />
                  </td>
                  <td>{r.hotelName}</td>
                  <td>{r.attribute.label}</td>
                  <td className="adm-strong">{formatAttributeValue(r.attribute, r.value, r.detail)}</td>
                  <td>
                    <span className="mx-small">{r.evidence}</span>{' '}
                    {r.sourceUrl ? (
                      <a className="mx-link mx-small" href={r.sourceUrl} target="_blank" rel="noreferrer">
                        {t.osm}
                      </a>
                    ) : null}
                  </td>
                  <td className="mx-small">{r.current ? `${formatAttributeValue(r.attribute, r.current.value, r.current.detail)} (${sk.admin.attributes.sources[r.current.source]})` : t.none}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mx-body">{t.empty}</p>
      )}
    </>
  )
}
