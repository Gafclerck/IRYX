import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { setAccessToken, setSessionUser } from '../api/auth-memory'
import { ReviewPage } from '../pages/ReviewPage'
import { createTestQueryClient, onMswRequest, setupUser } from './utils/test-utils'

function renderReviewPage(caseId = 'case-001') {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[`/cases/${caseId}/review`]}>
        <Routes>
          <Route path="/cases/:caseId/review" element={<ReviewPage />} />
          <Route path="/cases/:caseId/report" element={<div>Rapport</div>} />
          <Route path="/cases" element={<div>Liste des dossiers</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Story F4.8 / 14.2 - Arbitrage qualitatif des findings en porte H2', () => {
  let decisionRequests: { method: string; pathname: string }[]

  beforeEach(() => {
    setAccessToken('mock-valid-token')
    setSessionUser({ userName: 'Analyste Forensique', role: 'analyst' })
    decisionRequests = []
    onMswRequest((captured) => {
      const url = new URL(captured.url)
      if (url.pathname.includes('/findings') && captured.method !== 'GET') {
        decisionRequests.push({ method: captured.method, pathname: url.pathname })
      }
    })
  })

  it('affiche les findings, compteurs et garde le rapport bloqué sans finding validé', async () => {
    renderReviewPage()
    expect(await screen.findByTestId('review-findings-list')).toBeInTheDocument()
    expect(screen.getByTestId('review-count-validated')).toHaveTextContent('0')
    expect(screen.getByTestId('review-count-rejected')).toHaveTextContent('0')
    expect(screen.getByTestId('review-count-pending')).toHaveTextContent('2')
    const reportLink = screen.getByTestId('review-generate-report-link')
    expect(reportLink).toBeDisabled()
    expect(screen.getByTestId('review-report-blocked-note')).toHaveTextContent(
      'Le rapport reste indisponible tant qu’aucun constat n’est validé.',
    )
    expect(screen.queryByText(/à réaligner/i)).not.toBeInTheDocument()
  })

  it("n'envoie aucune décision H2 sans clic explicite et active les boutons pour l'analyste", async () => {
    renderReviewPage()
    await screen.findByTestId('review-findings-list')
    expect(screen.getByTestId('finding-validate-finding-001')).toBeEnabled()
    expect(screen.getByTestId('finding-reject-finding-001')).toBeEnabled()
    expect(decisionRequests).toHaveLength(0)
  })

  it('rejeter exige un motif obligatoire en français (Zod) avant d’envoyer la requête', async () => {
    const user = setupUser()
    renderReviewPage()
    await screen.findByTestId('review-findings-list')

    await user.click(screen.getByTestId('finding-reject-finding-001'))
    await user.click(screen.getByTestId('finding-reject-confirm-finding-001'))
    expect(await screen.findByTestId('finding-reject-error-finding-001')).toHaveTextContent(
      'Le motif du refus est obligatoire.',
    )
    expect(decisionRequests).toHaveLength(0)
  })

  it('affiche état vide', async () => {
    renderReviewPage('case-findings-empty')
    expect(await screen.findByTestId('review-empty-state')).toHaveTextContent(
      'Aucun constat à examiner.',
    )
  })

  it('affiche accès refusé 403', async () => {
    renderReviewPage('case-forbidden')
    expect(await screen.findByTestId('review-forbidden-state')).toBeInTheDocument()
  })

  it('affiche erreur serveur avec Réessayer', async () => {
    renderReviewPage('case-findings-error')
    const err = await screen.findByTestId('review-error-state')
    expect(within(err).getByTestId('review-retry')).toHaveTextContent('Réessayer')
  })

  it('active le lien rapport uniquement quand un finding validé est reçu du serveur', async () => {
    renderReviewPage('case-findings-validated')
    await screen.findByTestId('review-findings-list')
    expect(screen.getByTestId('review-count-validated')).toHaveTextContent('1')
    const reportLink = screen.getByTestId('review-generate-report-link')
    expect(reportLink).not.toBeDisabled()
    expect(reportLink).toHaveAttribute('href', '/cases/case-findings-validated/report')
  })

  it('affiche un statut inconnu sans bloquer la page et désactive ses actions', async () => {
    renderReviewPage('case-findings-unknown')
    await screen.findByTestId('review-findings-list')
    expect(screen.getByTestId('finding-status-finding-001')).toHaveTextContent(
      'État inconnu (unrecognized_finding_state)',
    )
    expect(screen.getByTestId('finding-validate-finding-001')).toBeDisabled()
  })
})
