import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { LandingPage } from '../pages/LandingPage'
import { clearAccessToken, setAccessToken } from '../api/auth-memory'

function renderLandingPage() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <LandingPage />
    </MemoryRouter>,
  )
}

describe('LandingPage publique IRYX', () => {
  beforeEach(() => {
    clearAccessToken()
  })

  afterEach(() => {
    cleanup()
    clearAccessToken()
  })

  it('affiche le titre principal retenu, les CTA clés et les captures de référence', () => {
    renderLandingPage()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /accélérez et fiabilisez l'analyse de vos preuves numériques\./i,
      }),
    ).toBeInTheDocument()

    expect(screen.getByTestId('hero-cta-register')).toHaveAttribute('href', '/register')
    expect(screen.getByTestId('hero-cta-app')).toHaveAttribute('href', '/login')
    expect(screen.getByTestId('hero-cta-demo')).toHaveAttribute('href', '#demonstration')
    expect(screen.getByTestId('landing-navbar-logo')).toBeInTheDocument()
  })

  it('ne contient aucun tiret long (em-dash ou en-dash) dans tout le contenu affiché', () => {
    const { container } = renderLandingPage()
    const fullText = container.textContent ?? ''

    expect(fullText).not.toContain('\u2014')
    expect(fullText).not.toContain('\u2013')
  })

  it('adapte les CTA principaux lorsque une session est déjà active', () => {
    setAccessToken('active-demo-token')
    renderLandingPage()

    expect(screen.getByTestId('hero-cta-register')).toHaveAttribute('href', '/cases')
    expect(screen.getByTestId('hero-cta-app')).toHaveAttribute('href', '/cases')
  })

  it('permet de naviguer entre les onglets de fonctionnalités et les étapes de démonstration', async () => {
    const user = userEvent.setup()
    renderLandingPage()

    const memoryTab = screen.getByRole('tab', { name: 'Preuves SHA-256' })
    await user.click(memoryTab)
    expect(
      screen.getByRole('heading', {
        name: /chaîne de possession et scellement cryptographique/i,
      }),
    ).toBeInTheDocument()

    const demoStep3 = screen.getByRole('tab', { name: /étape 3/i })
    await user.click(demoStep3)
    expect(screen.getByText(/observations extraites et normalisées/i)).toBeInTheDocument()
  })

  it('bascule les offres entre facturation mensuelle et annuelle et précise les offres non encore disponibles', async () => {
    const user = userEvent.setup()
    renderLandingPage()

    expect(screen.getByText('Abonnement annuel')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mensuel' }))
    expect(screen.getByText('Abonnement mensuel')).toBeInTheDocument()

    expect(screen.getByTestId('pricing-tier-pilot')).toHaveTextContent('Disponible')
    expect(screen.getByTestId('pricing-tier-cloud')).toHaveTextContent('Non encore disponible')
    expect(screen.getByTestId('pricing-tier-private')).toHaveTextContent('Non encore disponible')
    expect(screen.getByTestId('complementary-offer-pay-per-case')).toHaveTextContent(
      'Non encore disponible',
    )
    expect(screen.getByTestId('complementary-offer-services')).toHaveTextContent(
      'Non encore disponible',
    )
    expect(screen.getByTestId('complementary-offer-api-integrations')).toHaveTextContent(
      'Non encore disponible',
    )
  })

  it('ouvre et valide la modale de demande de démonstration', async () => {
    const user = userEvent.setup()
    renderLandingPage()

    await user.click(screen.getByRole('button', { name: /planifier une démo guidée/i }))
    expect(screen.getByTestId('demo-request-dialog')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /envoyer la demande/i }))
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/nom complet/i), 'Amina Diallo')
    await user.type(
      screen.getByLabelText(/adresse électronique professionnelle/i),
      'amina@banque-atlantique.example',
    )
    await user.type(screen.getByLabelText(/organisation/i), 'Banque Atlantique DFIR')
    await user.click(screen.getByRole('button', { name: /envoyer la demande/i }))

    expect(screen.getByText('Demande enregistrée')).toBeInTheDocument()
  })
})
