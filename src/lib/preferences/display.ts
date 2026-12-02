// Display preferences are per-viewer conveniences kept in localStorage.
// They are applied by an inline script before first paint so public pages
// stay static (no cookies() in the root layout).

export const THEME_STORAGE_KEY = 'mh-theme'
export const REDUCED_STORAGE_KEY = 'mh-reduced-transparency'
export const REDUCED_CLASS = 'mh-reduced'

export type ThemePreference = 'system' | 'light' | 'dark'

export const displayPreferencesScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark")d.setAttribute("data-theme",t);if(localStorage.getItem(${JSON.stringify(
  REDUCED_STORAGE_KEY,
)})==="1")d.classList.add(${JSON.stringify(REDUCED_CLASS)})}catch(e){}})()`

export function applyTheme(theme: ThemePreference): void {
  const root = document.documentElement
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)
  try {
    if (theme === 'system') localStorage.removeItem(THEME_STORAGE_KEY)
    else localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage can be unavailable (private mode); the choice still applies for this page view.
  }
}

export function applyReducedTransparency(reduced: boolean): void {
  document.documentElement.classList.toggle(REDUCED_CLASS, reduced)
  try {
    if (reduced) localStorage.setItem(REDUCED_STORAGE_KEY, '1')
    else localStorage.removeItem(REDUCED_STORAGE_KEY)
  } catch {
    // See applyTheme.
  }
}

export function readTheme(): ThemePreference {
  const attr = document.documentElement.getAttribute('data-theme')
  return attr === 'light' || attr === 'dark' ? attr : 'system'
}

export function readReducedTransparency(): boolean {
  return document.documentElement.classList.contains(REDUCED_CLASS)
}
