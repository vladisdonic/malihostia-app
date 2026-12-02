'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

export interface ClientViewer {
  signedIn: boolean
  premium?: boolean
  premiumUntil?: string | null
  premiumSource?: 'subscription' | 'grant' | null
  cancelScheduled?: boolean
  onboarded?: boolean
  displayName?: string | null
  children?: { birthYear: number; birthMonth: number }[]
}

type ViewerState = { status: 'loading'; viewer: null } | { status: 'ready'; viewer: ClientViewer }

interface ViewerContextValue {
  state: ViewerState
  /** Re-reads /api/me, e.g. right after a Premium purchase. */
  refresh: () => Promise<ClientViewer>
}

const ViewerContext = createContext<ViewerContextValue>({
  state: { status: 'loading', viewer: null },
  refresh: async () => ({ signedIn: false }),
})

async function loadViewer(): Promise<ClientViewer> {
  try {
    const r = await fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
    return r.ok ? ((await r.json()) as ClientViewer) : { signedIn: false }
  } catch {
    return { signedIn: false }
  }
}

/** Loads the signed-in viewer once per page view (public pages stay static). */
export function ViewerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ViewerState>({ status: 'loading', viewer: null })
  const refresh = useCallback(async () => {
    const viewer = await loadViewer()
    setState({ status: 'ready', viewer })
    return viewer
  }, [])
  useEffect(() => {
    let cancelled = false
    void loadViewer().then((viewer) => {
      if (!cancelled) setState({ status: 'ready', viewer })
    })
    return () => {
      cancelled = true
    }
  }, [])
  return <ViewerContext.Provider value={{ state, refresh }}>{children}</ViewerContext.Provider>
}

export function useViewer(): ViewerState {
  return useContext(ViewerContext).state
}

export function useRefreshViewer(): () => Promise<ClientViewer> {
  return useContext(ViewerContext).refresh
}

/** True once the viewer is known to have Premium. */
export function useIsPremium(): boolean {
  const state = useViewer()
  return state.status === 'ready' && state.viewer.premium === true
}
