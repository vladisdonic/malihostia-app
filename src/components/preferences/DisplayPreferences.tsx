'use client'

import { useSyncExternalStore } from 'react'
import { sk } from '@/copy/sk'
import { cn } from '@/lib/utils/cn'
import {
  applyReducedTransparency,
  applyTheme,
  readReducedTransparency,
  readTheme,
  type ThemePreference,
} from '@/lib/preferences/display'

// The <html> element is the source of truth (set by the inline script);
// this store only re-renders the controls when it changes.
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
function notify() {
  for (const l of listeners) l()
}

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: sk.preferences.themeSystem },
  { value: 'light', label: sk.preferences.themeLight },
  { value: 'dark', label: sk.preferences.themeDark },
]

export function DisplayPreferences({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'system' as const)
  const reduced = useSyncExternalStore(subscribe, readReducedTransparency, () => false)

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      <div role="group" aria-label={sk.preferences.theme} className="flex gap-1 rounded-full bg-sunken p-1">
        {THEMES.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={theme === t.value}
            onClick={() => {
              applyTheme(t.value)
              notify()
            }}
            className={cn(
              'min-h-11 rounded-full px-4 text-[15px] font-medium text-ink',
              theme === t.value && 'bg-surface font-semibold',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={reduced}
        onClick={() => {
          applyReducedTransparency(!reduced)
          notify()
        }}
        className={cn(
          'min-h-11 rounded-full border border-line px-4 text-[15px] font-medium text-ink',
          reduced && 'border-smrek bg-smrek-soft font-semibold',
        )}
      >
        {sk.preferences.reducedTransparency}
      </button>
    </div>
  )
}
