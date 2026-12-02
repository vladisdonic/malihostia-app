'use client'

import { createContext, useContext, type ReactNode } from 'react'

// Catalogue numbers shown in copy ("všetkých 71 parametrov"), computed on the
// server from the database instead of hardcoded.

export interface CatalogFacts {
  parameterCount: number | null
}

const CatalogFactsContext = createContext<CatalogFacts>({ parameterCount: null })

export function CatalogFactsProvider({ value, children }: { value: CatalogFacts; children: ReactNode }) {
  return <CatalogFactsContext.Provider value={value}>{children}</CatalogFactsContext.Provider>
}

export function useCatalogFacts(): CatalogFacts {
  return useContext(CatalogFactsContext)
}
