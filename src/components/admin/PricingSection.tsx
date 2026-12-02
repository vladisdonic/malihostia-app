'use client'

import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { approvePricing, deletePricingRule, rejectPricing } from '@/app/admin/actions'
import { approvalDefaults, suggestedChildRules } from '@/lib/admin/pricing-suggestion'
import type { AdminPricingSuggestion } from '@/lib/admin/queries'
import { formatDate, formatEur } from '@/lib/format/sk'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

interface Rule {
  id: string
  season_from: string
  season_to: string
  room_type: string
  base_price_2_adults_night: number | string
  board: string
  extra_adult_price: number | string | null
  min_nights: number
  child_rules: unknown
  source: string
}

function DeleteRule({ id, hotelId }: { id: string; hotelId: string }) {
  const [, action] = useActionState(deletePricingRule, initialActionState)
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="hotelId" value={hotelId} />
      <SubmitButton variant="ghost">{sk.admin.delete}</SubmitButton>
    </form>
  )
}

function SuggestionForm({ s, hotelId, today }: { s: AdminPricingSuggestion; hotelId: string; today: string }) {
  const [state, action] = useActionState(approvePricing, initialActionState)
  const [rejectState, reject] = useActionState(rejectPricing, initialActionState)
  const d = approvalDefaults(s.rule, today)
  const t = sk.admin.pricing
  const field = (name: string, label: string, value: string | number | null, type = 'text') => (
    <label className="adm-field">
      <span className="adm-label">{label}</span>
      <input className="adm-input" name={name} type={type} step={type === 'number' ? 'any' : undefined} defaultValue={value ?? ''} required={name !== 'extraAdultPrice'} />
    </label>
  )
  return (
    <div className="adm-sub">
      <p className="adm-quote">
        „{s.evidenceQuote}“{' '}
        <a className="mx-link" href={s.sourceUrl} target="_blank" rel="noreferrer">
          {new URL(s.sourceUrl).pathname || '/'}
        </a>
        <span className="mx-small block">{t.childRules(suggestedChildRules(s.rule).length)}</span>
      </p>
      <form action={action} className="adm-grid">
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="hotelId" value={hotelId} />
        {field('seasonFrom', t.seasonFrom, d.seasonFrom, 'date')}
        {field('seasonTo', t.seasonTo, d.seasonTo, 'date')}
        {field('roomType', t.roomType, d.roomType)}
        {field('basePrice', t.basePrice, d.basePrice, 'number')}
        <label className="adm-field">
          <span className="adm-label">{t.board}</span>
          <select className="adm-input" name="board" defaultValue={d.board}>
            {Object.entries(t.boards).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {field('extraAdultPrice', t.extraAdult, d.extraAdultPrice, 'number')}
        {field('localTax', t.localTax, d.localTax, 'number')}
        {field('minNights', t.minNights, d.minNights, 'number')}
        <div className="adm-actions is-wide">
          <SubmitButton>{t.approve}</SubmitButton>
          <ActionMessage state={state} />
        </div>
      </form>
      <form action={reject}>
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="hotelId" value={hotelId} />
        <SubmitButton variant="ghost">{sk.admin.suggestions.reject}</SubmitButton>
        <ActionMessage state={rejectState} />
      </form>
    </div>
  )
}

export function PricingSection({ hotelId, rules, suggestions, today }: { hotelId: string; rules: Rule[]; suggestions: AdminPricingSuggestion[]; today: string }) {
  const t = sk.admin.pricing
  return (
    <section className="adm-card" aria-labelledby="adm-pricing">
      <h2 id="adm-pricing" className="mx-h3">
        {t.title}
      </h2>
      <p className="mx-small">{t.lead}</p>
      {rules.length ? (
        <div className="adm-tablewrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th scope="col">{t.seasonFrom}</th>
                <th scope="col">{t.roomType}</th>
                <th scope="col">{t.board}</th>
                <th scope="col">{t.basePrice}</th>
                <th scope="col">{t.minNights}</th>
                <th scope="col">
                  <span className="sr-only">{sk.admin.delete}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td>
                    {formatDate(r.season_from)} – {formatDate(r.season_to)}
                  </td>
                  <td>
                    {r.room_type}
                    <span className="mx-small block">{t.childRules(Array.isArray(r.child_rules) ? r.child_rules.length : 0)}</span>
                  </td>
                  <td>{t.boards[r.board as keyof typeof t.boards] ?? r.board}</td>
                  <td>{formatEur(Number(r.base_price_2_adults_night))}</td>
                  <td>{r.min_nights}</td>
                  <td>
                    <DeleteRule id={r.id} hotelId={hotelId} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mx-small">{t.empty}</p>
      )}
      {suggestions.length ? (
        <>
          <h3 className="mx-h3 mt-4">{t.suggestionsTitle}</h3>
          {suggestions.map((s) => (
            <SuggestionForm key={s.id} s={s} hotelId={hotelId} today={today} />
          ))}
        </>
      ) : null}
    </section>
  )
}
