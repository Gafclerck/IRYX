import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LandingPage } from '../pages/LandingPage'
import { setAccessToken } from '../api/auth-memory'
import { setupUser } from './utils/test-utils'

function renderLandingPage() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <LandingPage />
    </MemoryRouter>,
  )
}

describe('LandingPage publique IRYX', () => {
  it('affiche le titre orienté IA, les CTA Créer un compte et Se connecter, le footer complet et le sélecteur de thème', () => {
    renderLandingPage()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /accélérez l'analyse de vos preuves numériques grâce à des agents ia supervisés\./i,
      }),
    ).toBeInTheDocument()

    const registerCta = screen.getByTestId('hero-cta-register')
    expect(registerCta).toHaveAttribute('href', '/register')
    expect(registerCta).toHaveTextContent('Créer un compte')

    expect(screen.getByTestId('hero-cta-app')).toHaveAttribute('href', '/login')
    expect(screen.getByTestId('landing-navbar-logo')).toBeInTheDocument()
    expect(screen.getAllByTestId('theme-toggle').length).toBeGreaterThan(0)

    const footer = screen.getByTestId('landing-footer')
    expect(footer).toHaveTextContent(/IRYX\. Tous droits réservés\./i)
    expect(footer).toHaveTextContent(/Architecture Evidence-First/i)
  })

  it('ne contient aucun tiret long (em-dash ou en-dash) ni mention de fonctionnalités non développées', () => {
    const { container } = renderLandingPage()
    const fullText = container.textContent ?? ''

    expect(fullText).not.toContain('\u2014')
    expect(fullText).not.toContain('\u2013')
    expect(fullText).not.toMatch(/non encore disponible/i)
    expect(fullText).not.toMatch(/demander une démo/i)
    expect(fullText).not.toMatch(/créer une organisation/i)
  })

  it('adapte les CTA principaux lorsqu’une session est déjà active', () => {
    setAccessToken('active-demo-token')
    renderLandingPage()

    expect(screen.getByTestId('hero-cta-register')).toHaveAttribute('href', '/cases')
    expect(screen.getByTestId('hero-cta-app')).toHaveAttribute('href', '/cases')
  })

  it('permet de naviguer entre les onglets d’aperçu produit', async () => {
    const user = setupUser()
    renderLandingPage()

    const evidenceTab = screen.getByRole('tab', { name: 'Preuves SHA-256' })
    await user.click(evidenceTab)
    expect(
      screen.getByRole('heading', {
        name: /chaîne de possession et scellement cryptographique/i,
      }),
    ).toBeInTheDocument()
  })
})
