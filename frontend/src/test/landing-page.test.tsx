import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LandingPage } from '../pages/LandingPage'
import { CompanyPage } from '../pages/CompanyPage'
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
    expect(footer).not.toHaveTextContent(/Architecture Evidence-First/i)
    expect(footer).not.toHaveTextContent(/Human-in-the-Loop/i)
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

  it('affiche les abonnements IRYX Cloud et bascule entre facturation mensuelle et annuelle', async () => {
    const user = setupUser()
    renderLandingPage()

    expect(screen.getByTestId('landing-pricing-section')).toBeInTheDocument()
    expect(screen.getByTestId('pricing-plan-starter')).toHaveTextContent('25 000 FCFA')
    expect(screen.getByTestId('pricing-plan-professional')).toHaveTextContent('65 000 FCFA')
    expect(screen.getByTestId('pricing-plan-business')).toHaveTextContent('150 000 FCFA')
    expect(screen.getByTestId('pricing-plan-enterprise')).toHaveTextContent('Sur devis')

    await user.click(screen.getByRole('button', { name: 'Annuel' }))

    expect(screen.getByTestId('pricing-plan-starter')).toHaveTextContent('250 000 FCFA')
    expect(screen.getByTestId('pricing-plan-professional')).toHaveTextContent('650 000 FCFA')
    expect(screen.getByTestId('pricing-plan-business')).toHaveTextContent('1 500 000 FCFA')
  })
})

describe('CompanyPage publique IRYX', () => {
  it('affiche la stratégie Open Core, IRYX Private, API et services professionnels sans tirets longs', async () => {
    const user = setupUser()
    const { container } = render(
      <MemoryRouter initialEntries={['/company']}>
        <CompanyPage />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('company-page')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /iryx-core/i })).toBeInTheDocument()
    expect(screen.getByTestId('company-open-core-detail')).toHaveTextContent('Apache 2.0')

    await user.click(screen.getByRole('tab', { name: /iryx-professional/i }))
    expect(screen.getByTestId('company-open-core-detail')).toHaveTextContent('Propriétaire')

    await user.click(screen.getByRole('tab', { name: /IRYX Private/i }))
    expect(screen.getByTestId('company-pillar-switcher')).toHaveTextContent(
      'Déploiement dédié ou On-Premise',
    )

    await user.click(screen.getByRole('tab', { name: /Investigation de fraude/i }))
    expect(screen.getByTestId('company-service-detail')).toHaveTextContent('Mobile Money')

    const fullText = container.textContent ?? ''
    expect(fullText).not.toContain('\u2014')
    expect(fullText).not.toContain('\u2013')
  })
})
