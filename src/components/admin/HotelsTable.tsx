'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { sk } from '@/copy/sk'
import { hotelsBulk } from '@/app/admin/hotely/actions'
import type { AdminHotelRow } from '@/lib/admin/queries'
import { formatDate, slovakDate } from '@/lib/format/sk'
import { cn } from '@/lib/utils/cn'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

const t = sk.admin.hotels

export function HotelsTable({ rows }: { rows: AdminHotelRow[] }) {
  const [state, action] = useActionState(hotelsBulk, initialActionState)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  // Only rows still on the page count.
  const chosen = rows.filter((r) => selected.has(r.id))
  const publishable = chosen.filter((r) => r.status !== 'published')
  const toggle = (id: string) =>
    setSelected((prev) => {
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
            <input type="checkbox" checked={chosen.length === rows.length} onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} />
            {t.selectAll}
          </label>
        ) : null}
        <SubmitButton name="decision" value="publish" disabled={!publishable.length}>
          {t.publishSelected(publishable.length)}
        </SubmitButton>
        <SubmitButton name="decision" value="questionnaire" variant="secondary" disabled={!chosen.length}>
          {t.questionnaireSelected(chosen.length)}
        </SubmitButton>
        <ActionMessage state={state} />
      </form>
      {rows.length ? (
        <div className="adm-tablewrap">
          <table className="adm-table" data-testid="admin-hotels">
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">{t.selectAll}</span>
                </th>
                <th scope="col">{t.columns.name}</th>
                <th scope="col">{t.columns.region}</th>
                <th scope="col">{t.columns.status}</th>
                <th scope="col">{t.columns.coverage}</th>
                <th scope="col">{t.columns.verified}</th>
                <th scope="col">{t.columns.pending}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h) => (
                <tr key={h.id}>
                  <td>
                    <input type="checkbox" checked={selected.has(h.id)} onChange={() => toggle(h.id)} aria-label={t.select(h.name)} />
                  </td>
                  <td>
                    <Link href={`/admin/hotely/${h.id}`} className="adm-strong">
                      {h.name}
                    </Link>
                    <span className="mx-small block">
                      {h.city}
                      {h.isDemo ? ` · ${t.demo}` : ''}
                    </span>
                  </td>
                  <td>{h.region}</td>
                  <td>
                    <span className={cn('adm-badge', `is-${h.status}`)}>{sk.admin.status[h.status]}</span>
                  </td>
                  <td>
                    <span className="adm-meter" style={{ '--v': h.coverage } as React.CSSProperties}>
                      <i />
                    </span>{' '}
                    {Math.round(h.coverage * 100)} %
                  </td>
                  <td>{h.lastVerifiedAt ? formatDate(slovakDate(h.lastVerifiedAt)) : t.never}</td>
                  <td>{h.pending || ''}</td>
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
