'use client'

import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { saveAttribute } from '@/app/admin/actions'
import type { AdminValue } from '@/lib/admin/queries'
import type { AttributeDefinition } from '@/lib/domain/types'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'
import { ValueInput } from './ValueInput'

export function AttributeForm({ hotelId, attr, value }: { hotelId: string; attr: AttributeDefinition; value: AdminValue | undefined }) {
  const [state, action] = useActionState(saveAttribute, initialActionState)
  const t = sk.admin.attributes
  return (
    <form action={action} className="adm-attr" data-key={attr.key}>
      <input type="hidden" name="hotelId" value={hotelId} />
      <input type="hidden" name="key" value={attr.key} />
      <div className="adm-attr-name">
        <b>{attr.label}</b>
        {attr.isPremium ? <span className="adm-tag">{t.premium}</span> : null}
        {attr.helpText ? <span className="mx-small block">{attr.helpText}</span> : null}
      </div>
      <ValueInput attr={attr} name="value" value={value?.value} label={t.value} />
      <label className="adm-field">
        <span className="adm-label">{t.detail}</span>
        <input className="adm-input" name="detail" defaultValue={value?.detail ?? ''} maxLength={160} />
      </label>
      <label className="adm-field">
        <span className="adm-label">{t.source}</span>
        <select className="adm-input" name="source" defaultValue={value?.source ?? 'editor'}>
          {Object.entries(t.sources).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="adm-field">
        <span className="adm-label">{t.verification}</span>
        <select className="adm-input" name="verification" defaultValue={value?.verification ?? 'unknown'}>
          {Object.entries(t.verifications).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <details className="adm-evidence">
        <summary className="mx-small">{value?.evidenceQuote ? `„${value.evidenceQuote.slice(0, 60)}…“` : t.evidenceQuote}</summary>
        <label className="adm-field">
          <span className="adm-label">{t.evidenceUrl}</span>
          <input className="adm-input" name="evidence_url" type="url" defaultValue={value?.evidenceUrl ?? ''} />
        </label>
        <label className="adm-field">
          <span className="adm-label">{t.evidenceQuote}</span>
          <textarea className="adm-input" name="evidence_quote" rows={2} maxLength={500} defaultValue={value?.evidenceQuote ?? ''} />
        </label>
      </details>
      <div className="adm-attr-save">
        <SubmitButton variant="secondary">{sk.admin.save}</SubmitButton>
        <ActionMessage state={state} />
      </div>
    </form>
  )
}
