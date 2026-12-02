'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { sk } from '@/copy/sk'
import { decideCandidates, dismissDuplicate, linkCandidate } from '@/app/admin/import/actions'
import type { ImportCandidateRow } from '@/lib/admin/import-queries'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

const t = sk.admin.import
const FORM_ID = 'import-bulk'

function RowAction({ id, action, label }: { id: string; action: typeof linkCandidate; label: string }) {
  const [state, formAction] = useActionState(action, initialActionState)
  return (
    <form action={formAction} className="adm-inline">
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="ghost">{label}</SubmitButton>
      <ActionMessage state={state} />
    </form>
  )
}

function Flags({ row }: { row: ImportCandidateRow }) {
  const reason = row.matchReason ? ` (${t.reason[row.matchReason]})` : ''
  return (
    <>
      {row.matchHotel ? (
        <span className="block">
          <span className="adm-tag">
            {t.matchesHotel(row.matchHotel.name)}
            {reason}
          </span>
          {row.status === 'new' ? <RowAction id={row.id} action={linkCandidate} label={t.link} /> : null}
        </span>
      ) : null}
      {row.duplicateOf ? (
        <span className="block">
          <span className="adm-tag">
            {t.duplicateOf(row.duplicateOf.name)}
            {reason}
          </span>
        </span>
      ) : null}
      {(row.matchHotel || row.duplicateOf) && row.status === 'new' ? <RowAction id={row.id} action={dismissDuplicate} label={t.dismiss} /> : null}
      {!row.hasRegion ? <span className="adm-tag">{t.noRegion}</span> : null}
      {!row.city ? <span className="adm-tag">{t.noCity}</span> : null}
      {row.gone ? <span className="adm-tag">{t.gone}</span> : null}
      {row.hotelId ? (
        <Link className="mx-link block" href={`/admin/hotely/${row.hotelId}`}>
          {t.openHotel}
        </Link>
      ) : null}
    </>
  )
}

export function ImportCandidates({ rows }: { rows: ImportCandidateRow[] }) {
  const [state, action] = useActionState(decideCandidates, initialActionState)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const selectable = rows.filter((r) => r.status === 'new')
  // Only rows still on the page count (after a decision they drop out of the "new" filter).
  const chosen = selectable.filter((r) => selected.has(r.id))
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  // The action bar stays mounted after the last row is decided, so its result message remains visible.
  return (
    <>
      <form id={FORM_ID} action={action} className="adm-actions">
        {selectable.length ? (
          <label className="adm-check">
            <input
              type="checkbox"
              checked={chosen.length === selectable.length}
              onChange={(e) => setSelected(e.target.checked ? new Set(selectable.map((r) => r.id)) : new Set())}
            />
            {t.selectAll}
          </label>
        ) : null}
        <SubmitButton name="decision" value="create" disabled={!chosen.length}>
          {t.createSelected(chosen.filter((r) => r.creatable).length)}
        </SubmitButton>
        <SubmitButton name="decision" value="reject" variant="ghost" disabled={!chosen.length}>
          {t.rejectSelected(chosen.length)}
        </SubmitButton>
        <ActionMessage state={state} />
      </form>
      {!rows.length ? (
        <p className="mx-body">{t.empty}</p>
      ) : (
        <div className="adm-tablewrap">
          <table className="adm-table" data-testid="import-candidates">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">{t.selectAll}</span>
                </th>
                <th scope="col">{t.columns.name}</th>
                <th scope="col">{t.columns.place}</th>
                <th scope="col">{t.columns.web}</th>
                <th scope="col">{t.columns.flags}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} data-testid="import-row">
                  <td>
                    {r.status === 'new' ? (
                      <input type="checkbox" form={FORM_ID} name="ids" value={r.id} checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label={t.select(r.name)} />
                    ) : null}
                  </td>
                  <td>
                    <b>{r.name}</b>
                    <span className="mx-small block">
                      {t.types[r.propertyType]}
                      {r.stars ? ` · ${'★'.repeat(r.stars)}` : ''} ·{' '}
                      <a className="mx-link" href={`https://www.openstreetmap.org/${r.sourceRef}`} target="_blank" rel="noreferrer">
                        {t.osm}
                      </a>
                    </span>
                  </td>
                  <td>
                    {r.city ?? '–'}
                    <span className="mx-small block">{[r.region, r.district].filter(Boolean).join(' · ')}</span>
                  </td>
                  <td>
                    {r.website ? (
                      <a className="mx-link" href={r.website} target="_blank" rel="noreferrer">
                        {r.websiteDomain}
                      </a>
                    ) : (
                      '–'
                    )}
                    {r.phone ? <span className="mx-small block">{r.phone}</span> : null}
                  </td>
                  <td>
                    <Flags row={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
