'use client'

import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { startExtraction } from '@/app/admin/actions'
import type { AdminRun } from '@/lib/admin/queries'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

function when(iso: string): string {
  return new Intl.DateTimeFormat('sk-SK', { timeZone: 'Europe/Bratislava', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

export function ExtractionPanel({ hotelId, website, runs }: { hotelId: string; website: string | null; runs: AdminRun[] }) {
  const [state, action] = useActionState(startExtraction, initialActionState)
  const t = sk.admin.extraction
  const last = runs[0]
  return (
    <section className="adm-card" aria-labelledby="adm-extract">
      <h2 id="adm-extract" className="mx-h3">
        {t.title}
      </h2>
      <p className="mx-small">{t.lead}</p>
      <form action={action} className="adm-inline">
        <input type="hidden" name="hotelId" value={hotelId} />
        <label className="adm-field is-grow">
          <span className="adm-label">{t.url}</span>
          <input className="adm-input" type="url" name="url" required defaultValue={website ?? ''} placeholder="https://www.hotel.sk" />
        </label>
        <SubmitButton pendingLabel={t.running}>{t.run}</SubmitButton>
      </form>
      <ActionMessage state={state} />
      {last ? (
        <details className="adm-run">
          <summary className="mx-small">
            {last.status === 'failed'
              ? t.failedRun(when(last.createdAt), last.error ?? '')
              : t.lastRun(when(last.createdAt), last.model ?? '', last.costUsd !== null ? `${last.costUsd.toFixed(3)} $` : null)}
          </summary>
          {last.pages.length ? (
            <>
              <p className="adm-label">{t.pages}</p>
              <ul className="adm-list">
                {last.pages.map((p) => (
                  <li key={p.url}>
                    <a className="mx-link" href={p.url} target="_blank" rel="noreferrer">
                      {p.title || p.url}
                    </a>{' '}
                    <span className="mx-small">{p.chars.toLocaleString('sk-SK')} znakov</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </details>
      ) : null}
    </section>
  )
}
