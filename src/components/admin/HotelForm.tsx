'use client'

import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { createHotel, updateHotel } from '@/app/admin/actions'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

export interface HotelFormValues {
  id?: string
  name: string
  slug: string
  region_id: string
  city: string
  property_type: string
  stars: number | null
  website: string | null
  phone: string | null
  email: string | null
  address: string | null
  lat: number | null
  lng: number | null
  short_description: string | null
  highlights: string[]
  warning: string | null
  price_from_eur: number | null
  accepts_recreation_vouchers: boolean | null
  pets_allowed: boolean | null
  status: 'draft' | 'published' | 'hidden'
}

const tri = (v: boolean | null) => (v === null ? '' : String(v))

export function HotelForm({ hotel, regions }: { hotel?: HotelFormValues; regions: { id: string; name: string }[] }) {
  const [state, action] = useActionState(hotel?.id ? updateHotel : createHotel, initialActionState)
  const f = sk.admin.fields
  // After a rejected submit, show what the editor typed instead of the stored values.
  const echo = (name: string, fallback: string) => state.values?.[name] ?? fallback
  const text = (name: keyof HotelFormValues, label: string, opts: { type?: string; required?: boolean; wide?: boolean } = {}) => (
    <label className={opts.wide ? 'adm-field is-wide' : 'adm-field'}>
      <span className="adm-label">{label}</span>
      <input className="adm-input" name={name} type={opts.type ?? 'text'} required={opts.required} defaultValue={echo(name, hotel ? String(hotel[name] ?? '') : '')} step={opts.type === 'number' ? 'any' : undefined} />
    </label>
  )
  const triSelect = (name: 'accepts_recreation_vouchers' | 'pets_allowed', label: string) => (
    <label className="adm-field">
      <span className="adm-label">{label}</span>
      <select className="adm-input" name={name} defaultValue={echo(name, hotel ? tri(hotel[name]) : '')}>
        <option value="">{f.unknown}</option>
        <option value="true">{f.yes}</option>
        <option value="false">{f.no}</option>
      </select>
    </label>
  )

  return (
    <form action={action} className="adm-form" data-testid="hotel-form">
      {hotel?.id ? <input type="hidden" name="id" value={hotel.id} /> : null}
      <div className="adm-grid">
        {text('name', f.name, { required: true })}
        {hotel?.id ? text('slug', f.slug) : null}
        <label className="adm-field">
          <span className="adm-label">{f.region}</span>
          <select className="adm-input" name="region_id" required defaultValue={echo('region_id', hotel?.region_id ?? '')}>
            <option value="" disabled>
              —
            </option>
            {regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        {text('city', f.city, { required: true })}
        <label className="adm-field">
          <span className="adm-label">{f.propertyType}</span>
          <select className="adm-input" name="property_type" defaultValue={echo('property_type', hotel?.property_type ?? 'hotel')}>
            {Object.entries(sk.admin.propertyTypes).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {text('stars', f.stars, { type: 'number' })}
        {text('website', f.website, { type: 'url' })}
        {hotel?.id ? (
          <>
            {text('phone', f.phone)}
            {text('email', f.email, { type: 'email' })}
            {text('address', f.address, { wide: true })}
            {text('lat', f.lat, { type: 'number' })}
            {text('lng', f.lng, { type: 'number' })}
            {text('price_from_eur', f.priceFrom, { type: 'number' })}
            {triSelect('accepts_recreation_vouchers', f.vouchers)}
            {triSelect('pets_allowed', f.pets)}
            <label className="adm-field">
              <span className="adm-label">{f.status}</span>
              <select className="adm-input" name="status" defaultValue={hotel.status}>
                {(['draft', 'published', 'hidden'] as const).map((s) => (
                  <option key={s} value={s}>
                    {sk.admin.status[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field is-wide">
              <span className="adm-label">{f.shortDescription}</span>
              <textarea className="adm-input" name="short_description" rows={3} maxLength={600} defaultValue={hotel.short_description ?? ''} />
            </label>
            <label className="adm-field is-wide">
              <span className="adm-label">{f.highlights}</span>
              <textarea className="adm-input" name="highlights" rows={3} defaultValue={hotel.highlights.join('\n')} />
            </label>
            {text('warning', f.warning, { wide: true })}
          </>
        ) : null}
      </div>
      <div className="adm-actions">
        <SubmitButton>{hotel?.id ? sk.admin.save : sk.admin.newHotel.create}</SubmitButton>
        <ActionMessage state={state} />
      </div>
    </form>
  )
}
