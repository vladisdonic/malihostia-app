'use client'

import Image from 'next/image'
import { useActionState } from 'react'
import { sk } from '@/copy/sk'
import { updatePhoto, uploadPhotos } from '@/app/admin/actions'
import { photoUrl, type HotelPhoto } from '@/lib/catalog/photos'
import { ActionMessage, SubmitButton, initialActionState } from './FormBits'

function PhotoItem({ hotelId, photo, index, count }: { hotelId: string; photo: HotelPhoto; index: number; count: number }) {
  const [state, action] = useActionState(updatePhoto, initialActionState)
  const t = sk.admin.photos
  const hidden = (
    <>
      <input type="hidden" name="hotelId" value={hotelId} />
      <input type="hidden" name="path" value={photo.path} />
    </>
  )
  return (
    <li className="adm-photo">
      <div className="adm-photo-img">
        <Image src={photoUrl(photo.path)} alt={photo.alt} fill sizes="200px" />
        {index === 0 ? <span className="adm-tag">{t.main}</span> : null}
      </div>
      <form action={action} className="adm-photo-meta">
        {hidden}
        <input type="hidden" name="op" value="meta" />
        <label className="adm-field">
          <span className="adm-label">{t.alt}</span>
          <input className="adm-input" name="alt" defaultValue={photo.alt} maxLength={200} />
        </label>
        <label className="adm-field">
          <span className="adm-label">{t.credit}</span>
          <input className="adm-input" name="credit" defaultValue={photo.credit} maxLength={120} required />
        </label>
        <label className="adm-field">
          <span className="adm-label">{t.source}</span>
          <select className="adm-input" name="source" defaultValue={photo.source}>
            {Object.entries(t.sources).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <SubmitButton variant="secondary">{sk.admin.save}</SubmitButton>
      </form>
      <div className="adm-actions">
        {(['up', 'down', 'delete'] as const).map((op) => (
          <form key={op} action={action}>
            {hidden}
            <input type="hidden" name="op" value={op} />
            <SubmitButton variant="ghost" disabled={(op === 'up' && index === 0) || (op === 'down' && index === count - 1)}>
              {op === 'up' ? t.up : op === 'down' ? t.down : sk.admin.delete}
            </SubmitButton>
          </form>
        ))}
      </div>
      <ActionMessage state={state} />
    </li>
  )
}

export function PhotosSection({ hotelId, photos }: { hotelId: string; photos: HotelPhoto[] }) {
  const [state, action] = useActionState(uploadPhotos, initialActionState)
  const t = sk.admin.photos
  return (
    <section className="adm-card" aria-labelledby="adm-photos">
      <h2 id="adm-photos" className="mx-h3">
        {t.title}
      </h2>
      <p className="mx-small">{t.lead}</p>
      <form action={action} className="adm-grid">
        <input type="hidden" name="hotelId" value={hotelId} />
        <label className="adm-field is-wide">
          <span className="adm-label">{t.choose}</span>
          <input className="adm-input" type="file" name="files" accept="image/jpeg,image/png,image/webp,image/avif" multiple required />
        </label>
        <label className="adm-field">
          <span className="adm-label">{t.credit}</span>
          <input className="adm-input" name="credit" maxLength={120} required />
        </label>
        <label className="adm-field">
          <span className="adm-label">{t.source}</span>
          <select className="adm-input" name="source" defaultValue="hotel">
            {Object.entries(t.sources).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="adm-field is-wide">
          <span className="adm-label">{t.alt}</span>
          <input className="adm-input" name="alt" maxLength={200} />
        </label>
        <div className="adm-actions is-wide">
          <SubmitButton>{t.upload}</SubmitButton>
          <ActionMessage state={state} />
        </div>
      </form>
      {photos.length ? (
        <ul className="adm-photos">
          {photos.map((p, i) => (
            <PhotoItem key={p.path} hotelId={hotelId} photo={p} index={i} count={photos.length} />
          ))}
        </ul>
      ) : (
        <p className="mx-small">{t.empty}</p>
      )}
    </section>
  )
}
