'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { suggestEdit, type EditState } from '@/app/hotelier/actions'
import { sk } from '@/copy/sk'
import type { GapView } from '@/lib/hotelier/queries'
import { SubmitButton } from '@/components/admin/FormBits'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Sheet, SheetClose, SheetTitle } from '@/components/ui/Sheet'

// "Medzery v údajoch" (brief §13): unknown parameters by possible gain; the
// hotel answers in a sheet and the value waits for the editor.

const PAGE = 10

export function GapsList({ hotelId, gaps, known, parameters }: { hotelId: string; gaps: GapView[]; known: number; parameters: number }) {
  const t = sk.hotelier
  const [all, setAll] = useState(false)
  const [editing, setEditing] = useState<GapView | null>(null)
  const [sent, setSent] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const onSent = (key: string) => {
    setSent((s) => new Set(s).add(key))
    setEditing(null)
    setToast(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(false), 2400)
  }
  const shown = all ? gaps : gaps.slice(0, PAGE)

  return (
    <section className="hx-card" aria-labelledby="hxGapT" id="medzery">
      <div className="hx-gapshead">
        <div>
          <h2 className="mx-h2" id="hxGapT">
            {t.gapsTitle}
          </h2>
          <p className="mx-small">{t.gapsLead}</p>
        </div>
        <span className="mx-small mx-num">{t.filled(known, parameters)}</span>
      </div>
      {gaps.length ? (
        <ul className="hx-gaps">
          {shown.map((g) => {
            const pending = g.pending || sent.has(g.key)
            const band = sk.ageBands[g.band]
            return (
              <li key={g.key} className="hx-gap">
                <div>
                  <b>{g.label}</b>
                  {g.help ? <span className="mx-small">{g.help}</span> : null}
                </div>
                <div className="hx-gap-meta">
                  {g.gain > 0 ? (
                    <>
                      <span className={`hx-band mh-band-${band.token}`}>
                        <i />
                        {band.label}
                      </span>
                      <span className="hx-gap-pot">
                        {t.gain(g.gain)}
                        <small>{t.gainNote(band.label)}</small>
                      </span>
                    </>
                  ) : (
                    <span className="hx-gap-pot">
                      {t.gainNone}
                      <small>{t.gainNoneNote}</small>
                    </span>
                  )}
                </div>
                <div className="hx-gap-act">
                  {pending ? (
                    <span className="hx-pending">
                      <i className="mh-dot mh-dot-hotel" aria-hidden="true" />
                      {t.pending}
                    </span>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => setEditing(g)} aria-label={`${t.fill}: ${g.label}`}>
                      {t.fill}
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mx-body">{t.noGaps}</p>
      )}
      {!all && gaps.length > PAGE ? (
        <button className="hx-linkbtn" type="button" onClick={() => setAll(true)}>
          {t.moreGaps(gaps.length - PAGE)}
        </button>
      ) : null}

      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={t.edit.eyebrow}>
        {editing ? <EditForm key={editing.key} hotelId={hotelId} gap={editing} onSent={onSent} /> : null}
      </Sheet>
      {toast ? (
        <div className="hx-toast" role="status">
          {t.edit.sent}
        </div>
      ) : null}
    </section>
  )
}

function EditForm({ hotelId, gap, onSent }: { hotelId: string; gap: GapView; onSent: (key: string) => void }) {
  const t = sk.hotelier.edit
  const [value, setValue] = useState('')
  const [detail, setDetail] = useState('')
  const [evidence, setEvidence] = useState('')
  const [state, action] = useActionState<EditState, FormData>(async (prev, form) => {
    const result = await suggestEdit(prev, form)
    if (result.ok) onSent(gap.key)
    return result
  }, { ok: false, message: null })

  return (
    <form action={action} className="hx-stack">
      <input type="hidden" name="hotelId" value={hotelId} />
      <input type="hidden" name="key" value={gap.key} />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="mx-eyebrow">{t.eyebrow}</p>
          <SheetTitle className="mx-h2">{gap.label}</SheetTitle>
        </div>
        <SheetClose className="rv-round" aria-label={t.close}>
          <Icon name="zavriet" size={20} />
        </SheetClose>
      </div>
      {gap.question || gap.help ? <p className="mx-body hx-ink">{gap.question ?? gap.help}</p> : null}

      {gap.valueType === 'bool' ? (
        <>
          <input type="hidden" name="value" value={value} />
          <div className="hx-seg3" role="group" aria-label={gap.question ?? gap.label}>
            {(['true', 'false'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={value === v} onClick={() => setValue(v)}>
                {v === 'true' ? t.yes : t.no}
              </button>
            ))}
          </div>
        </>
      ) : gap.valueType === 'enum' ? (
        <div>
          <label className="hx-label" htmlFor="hxVal">
            {t.valueLabel(undefined)}
          </label>
          <select className="hx-input hx-select" id="hxVal" name="value" value={value} onChange={(e) => setValue(e.target.value)} required>
            <option value="">{t.pick}</option>
            {gap.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div>
          <label className="hx-label" htmlFor="hxVal">
            {t.valueLabel(gap.unit ?? undefined)}
          </label>
          <input
            className="hx-input"
            id="hxVal"
            name="value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            inputMode={gap.valueType === 'number' ? 'decimal' : undefined}
            maxLength={300}
            required
          />
        </div>
      )}

      <div>
        <label className="hx-label" htmlFor="hxDetail">
          {t.detail}
        </label>
        <textarea className="hx-ta" id="hxDetail" name="detail" maxLength={300} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={t.detailPlaceholder} />
      </div>
      <div>
        <label className="hx-label" htmlFor="hxEvidence">
          {t.evidence}
        </label>
        <input className="hx-input" id="hxEvidence" name="evidence" type="url" inputMode="url" maxLength={500} value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="https://" />
      </div>
      <div className="hx-info">
        <svg className="mh-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="12" cy="12" r="8.6" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
        <span>{t.info}</span>
      </div>
      {!state.ok && state.message ? (
        <p className="hx-err" role="alert">
          {state.message}
        </p>
      ) : null}
      <div className="hx-row">
        <SheetClose className="mh-btn mh-btn-ghost">{t.cancel}</SheetClose>
        <SubmitButton variant="primary" size="md" disabled={value === ''} className="flex-1">
          {t.submit}
        </SubmitButton>
      </div>
    </form>
  )
}
