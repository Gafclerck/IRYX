import { createContext, useContext } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'iryx-ui-theme'

export interface ThemeContextValue {
  readonly theme: ThemePreference
  readonly resolvedTheme: ResolvedTheme
  readonly setTheme: (theme: ThemePreference) => void
  readonly toggleTheme: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function readSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function readStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system'
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw
  } catch {
    // Stockage indisponible
  }
  return 'system'
}

export function applyResolvedTheme(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(resolved)
  root.style.colorScheme = resolved
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (ctx) return ctx

  const domIsDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  const fallbackResolved: ResolvedTheme = domIsDark ? 'dark' : readSystemTheme()

  return {
    theme: 'system',
    resolvedTheme: fallbackResolved,
    setTheme: (nextTheme: ThemePreference) => {
      const resolved = nextTheme === 'system' ? readSystemTheme() : nextTheme
      applyResolvedTheme(resolved)
    },
    toggleTheme: () => {
      const next: ResolvedTheme = fallbackResolved === 'dark' ? 'light' : 'dark'
      applyResolvedTheme(next)
    },
  }
}
