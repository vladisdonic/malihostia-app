'use client'

import { useSearchParams } from 'next/navigation'
import { useMemo } from 'react'
import { familyAges } from '@/lib/domain/age'
import { activeBands } from '@/lib/search/filter'
import { parseSearch } from '@/lib/search/params'
import { useViewer } from '@/components/viewer/ViewerProvider'

function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Family context on public (ISR) pages, read on the client so the page itself
 * stays static: the URL (?deti=1,4&od=…) wins, otherwise the signed-in
 * family profile (ages on the arrival day, or today).
 */
export function useFamily() {
  const params = useSearchParams()
  const { viewer } = useViewer()
  return useMemo(() => {
    const state = parseSearch(Object.fromEntries(params.entries()))
    const fromProfile = viewer?.children?.length ? familyAges(viewer.children, state.od ?? todayIso()) : []
    const ages = state.deti.length ? state.deti : fromProfile
    return {
      ages,
      /** Ages on a given arrival day (URL ages are taken as given). */
      agesOn: (date: string): number[] => (state.deti.length ? state.deti : viewer?.children?.length ? familyAges(viewer.children, date) : []),
      bands: activeBands(ages),
      od: state.od,
      do: state.do,
      hasKids: ages.length > 0,
      fromProfile: !state.deti.length && fromProfile.length > 0,
    }
  }, [params, viewer])
}
