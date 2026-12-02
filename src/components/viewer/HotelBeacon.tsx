'use client'

import { useEffect } from 'react'
import { track } from '@/lib/analytics/track'

/** Counts one anonymous view / comparison per page load (sendBeacon, fire and forget). */
export function HotelBeacon({ slugs, event }: { slugs: string[]; event: 'view' | 'compare' }) {
  const key = slugs.join(',')
  useEffect(() => {
    for (const slug of key.split(',').filter(Boolean)) {
      if (event === 'view') track('hotel_view', { hotel: slug })
      const body = JSON.stringify({ slug, event })
      if (!navigator.sendBeacon?.('/api/events', new Blob([body], { type: 'application/json' }))) {
        void fetch('/api/events', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {})
      }
    }
  }, [key, event])
  return null
}
