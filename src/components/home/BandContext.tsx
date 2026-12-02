'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import type { AgeBand } from '@/lib/domain/types'

// Band picked in "Pre koho hľadáte?" drives the tiles, best line and map.
const BandContext = createContext<{ band: AgeBand; setBand: (b: AgeBand) => void } | null>(null)

export function BandProvider({ initial, children }: { initial: AgeBand; children: ReactNode }) {
  const [band, setBand] = useState<AgeBand>(initial)
  return <BandContext.Provider value={{ band, setBand }}>{children}</BandContext.Provider>
}

export function useBand() {
  const ctx = useContext(BandContext)
  if (!ctx) throw new Error('useBand must be used inside BandProvider')
  return ctx
}
