'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { submitQuestionnaire, type QuestionnaireState } from '@/app/(public)/dotaznik/[token]/actions'
import { answerField, detailField } from '@/lib/domain/questionnaire'
import { CATEGORY_KEYS, type AttributeDefinition } from '@/lib/domain/types'

const t = sk.questionnaire
const initial: QuestionnaireState = { status: 'idle', message: null }

function Options({ name, options, value }: { name: string; options: readonly (readonly [string, string])[]; value: string }) {
  return options.map(([v, label]) => (
    <label key={v} className="qn-opt">
      <input type="radio" name={name} value={v} defaultChecked={value === v} />
      <span>{label}</span>
    </label>
  ))
}

function Question({ a, values }: { a: AttributeDefinition; values: Record<string, string> }) {
  const name = answerField(a.key)
  const value = values[name] ?? ''
  const note = values[detailField(a.key)] ?? ''
  const id = `qn-${a.key}`
  return (
    <div className="rv-q" data-testid="questionnaire-question">
      {a.valueType === 'number' ? (
        <label className="flex flex-col gap-3" htmlFor={id}>
          <span className="rv-qt">{t.numberLabel(a.label, a.unit ?? null)}</span>
          <input id={id} className="qn-input" name={name} inputMode="decimal" autoComplete="off" defaultValue={value} />
        </label>
      ) : (
        <fieldset className="flex flex-col gap-3 border-0 p-0 m-0">
          <legend className="rv-qt">{a.helpText ? `${a.label} – ${a.helpText}` : a.label}</legend>
          <div className={a.valueType === 'enum' ? 'qn-opts is-enum' : 'qn-opts'}>
            <Options
              name={name}
              value={value}
              options={[
                ...(a.valueType === 'bool'
                  ? ([
                      ['true', t.yes],
                      ['false', t.no],
                    ] as const)
                  : (a.enumOptions ?? []).map((o) => [o.value, o.label] as const)),
                ['', t.dontKnow],
              ]}
            />
          </div>
        </fieldset>
      )}
      <details className="qn-note" open={note !== ''}>
        <summary>{t.note}</summary>
        <input className="qn-input" name={detailField(a.key)} maxLength={300} placeholder={t.notePlaceholder} aria-label={`${t.note}: ${a.label}`} defaultValue={note} />
      </details>
    </div>
  )
}

export function QuestionnaireForm({ token, hotelName, attributes }: { token: string; hotelName: string; attributes: AttributeDefinition[] }) {
  const [state, action, pending] = useActionState(submitQuestionnaire, initial)
  const values = state.values ?? {}

  if (state.status === 'done') {
    return (
      <section className="flex flex-col gap-4" aria-live="polite">
        <h2 className="mx-h1">{t.thanksTitle}</h2>
        <p className="mx-body">{t.thanksBody(state.count ?? 0)}</p>
        <p className="mx-body">{t.claim}</p>
        <Link className="mh-btn mh-btn-secondary w-fit no-underline" href="/pre-hotely">
          {t.claimCta}
        </Link>
      </section>
    )
  }

  const groups = CATEGORY_KEYS.map((c) => ({ c, items: attributes.filter((a) => a.categoryKey === c) })).filter((g) => g.items.length)
  return (
    <form action={action} className="flex flex-col gap-6" aria-label={t.title(hotelName)}>
      <input type="hidden" name="token" value={token} />
      {groups.map(({ c, items }) => (
        <fieldset key={c} className="qn-cat">
          <legend>{sk.categories[c]}</legend>
          {items.map((a) => (
            <Question key={a.key} a={a} values={values} />
          ))}
        </fieldset>
      ))}

      <section className="rv-q" aria-labelledby="qn-respondent">
        <h2 id="qn-respondent" className="rv-qt">
          {t.respondentTitle}
        </h2>
        <p className="mx-small">{t.respondentLead}</p>
        <label className="flex flex-col gap-2">
          <span className="rv-label">{t.name}</span>
          <input className="qn-input" name="name" autoComplete="name" maxLength={120} required defaultValue={values.name ?? ''} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="rv-label">{t.role}</span>
          <input className="qn-input" name="role" autoComplete="organization-title" maxLength={120} required placeholder={t.rolePlaceholder} defaultValue={values.role ?? ''} />
        </label>
        <label className="qn-confirm">
          <input type="checkbox" name="confirm" required defaultChecked={values.confirm === 'on'} />
          <span>{t.confirm}</span>
        </label>
      </section>

      {state.status === 'error' ? (
        <p className="mx-warn" role="alert">
          {state.message}
        </p>
      ) : null}
      <button className="mh-btn mh-btn-primary w-full" type="submit" disabled={pending} aria-busy={pending}>
        {pending ? t.sending : t.submit}
      </button>
    </form>
  )
}
