import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { THEME_STORAGE_KEY, ThemeProvider, ThemeToggle, useThemeLogo } from '../features/theme'
import { setupUser } from './utils/test-utils'

function LogoProbe() {
  const logo = useThemeLogo('brand')
  return <span data-testid="logo-tone">{logo.tone}</span>
}

function mockMatchMedia(prefersDark: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' ? prefersDark : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

describe('Système de double thème Clair / Sombre', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('light', 'dark')
  })

  it('suit la préférence système sombre au chargement puis bascule manuellement avec persistance', async () => {
    mockMatchMedia(true)
    const user = setupUser()

    render(
      <ThemeProvider>
        <ThemeToggle />
        <LogoProbe />
      </ThemeProvider>,
    )

    expect(document.documentElement).toHaveClass('dark')
    expect(screen.getByTestId('logo-tone')).toHaveTextContent('periwinkle')

    const toggle = screen.getByTestId('theme-toggle')
    expect(toggle).toHaveAttribute('aria-label', 'Passer en mode clair')

    await user.click(toggle)

    expect(document.documentElement).toHaveClass('light')
    expect(document.documentElement).not.toHaveClass('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(screen.getByTestId('logo-tone')).toHaveTextContent('science-blue')
    expect(toggle).toHaveAttribute('aria-label', 'Passer en mode sombre')
  })

  it('suit la préférence système claire par défaut lorsque le système est en mode clair', () => {
    mockMatchMedia(false)

    render(
      <ThemeProvider>
        <ThemeToggle />
        <LogoProbe />
      </ThemeProvider>,
    )

    expect(document.documentElement).toHaveClass('light')
    expect(screen.getByTestId('logo-tone')).toHaveTextContent('science-blue')
    expect(screen.getByTestId('theme-toggle')).toHaveAttribute('aria-label', 'Passer en mode sombre')
  })
})
