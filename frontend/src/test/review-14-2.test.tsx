import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { clearAccessToken, setAccessToken, setSessionUser } from '../api/auth-memory'
import { ReviewPage } from '../pages/ReviewPage'
import { resetMockCases, resetMockReview } from './mocks/handlers'
import { server } from './mocks/server'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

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

describe('Story 14.2 — Arbitrage H2 actif & Porte de confidentialité H3 Presidio', () => {
  let originalFetch: typeof globalThis.fetch
  let reviewCalls: { url: string; body: unknown }[]
  let h2Calls: { url: string; body: unknown }[]
  let h3Calls: { url: string; body: unknown }[]
  let storageSetItem: ReturnType<typeof vi.spyOn>
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    user = userEvent.setup({ delay: null })
    setAccessToken('mock-valid-token')
    setSessionUser({ userName: 'Analyste Forensique', role: 'analyst' })
    resetMockCases()
    resetMockReview()

    reviewCalls = []
    h2Calls = []
    h3Calls = []
    originalFetch = globalThis.fetch
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const captured = input instanceof Request ? input.clone() : new Request(input, init)
      const url = new URL(captured.url)
      if (captured.method === 'POST' && /\/findings\/[^/]+\/review$/.test(url.pathname)) {
        const cloned = captured.clone()
        const body = await cloned.json().catch(() => null)
        reviewCalls.push({ url: url.pathname, body })
      }
      if (captured.method === 'POST' && /\/gates\/h2$/.test(url.pathname)) {
        const cloned = captured.clone()
        const body = await cloned.json().catch(() => null)
        h2Calls.push({ url: url.pathname, body })
      }
      if (captured.method === 'POST' && /\/gates\/h3$/.test(url.pathname)) {
        const cloned = captured.clone()
        const body = await cloned.json().catch(() => null)
        h3Calls.push({ url: url.pathname, body })
      }
      return originalFetch(input, init)
    }) as typeof fetch

    storageSetItem = vi.spyOn(Storage.prototype, 'setItem')
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
    server.resetHandlers()
    clearAccessToken()
  })

  it('valide et rejette les findings via POST .../review, met à jour les compteurs et clôture H2', async () => {
    renderReviewPage()

    expect(await screen.findByTestId('review-findings-list')).toBeInTheDocument()
    expect(screen.getByTestId('h2-proceed-btn')).toBeDisabled()

    // Ajustement optionnel de sévérité sur finding-001 puis validation
    await user.selectOptions(screen.getByTestId('finding-severity-select-finding-001'), 'critical')
    await user.click(screen.getByTestId('finding-validate-finding-001'))

    await waitFor(() => expect(screen.getByTestId('review-count-validated')).toHaveTextContent('1'))
    expect(screen.getByTestId('review-count-pending')).toHaveTextContent('1')
    expect(reviewCalls[0]?.body).toEqual({
      action: 'validate',
      severity: 'critical',
      confidence: null,
    })

    // Rejet motivé sur finding-002
    await user.click(screen.getByTestId('finding-reject-finding-002'))
    await user.type(
      screen.getByTestId('finding-reject-reason-finding-002'),
      'Faux positif lié à une tâche planifiée légitime.',
    )
    await user.click(screen.getByTestId('finding-reject-confirm-finding-002'))

    await waitFor(() => expect(screen.getByTestId('review-count-rejected')).toHaveTextContent('1'))
    expect(screen.getByTestId('review-count-pending')).toHaveTextContent('0')
    expect(reviewCalls[1]?.body).toEqual({
      action: 'reject',
      severity: null,
      confidence: null,
    })

    // Clôture H2 désormais active
    const proceedBtn = screen.getByTestId('h2-proceed-btn')
    expect(proceedBtn).toBeEnabled()
    await user.click(proceedBtn)

    await waitFor(() => expect(h2Calls).toHaveLength(1))
    expect(h2Calls[0]?.body).toEqual({ decision: 'proceed' })
    expect(await screen.findByTestId('h2-decision-feedback')).toHaveTextContent(
      'Porte H2 validée',
    )
    expect(storageSetItem).not.toHaveBeenCalled()
  })

  it('charge l’aperçu Presidio H3 dès >= 1 finding validé, bloque approve sans case cochée et autorise le refus local', async () => {
    renderReviewPage()
    expect(await screen.findByTestId('review-findings-list')).toBeInTheDocument()

    // Avant tout finding validé : H3 bloqué
    expect(screen.getByTestId('h3-blocked-note')).toBeInTheDocument()
    expect(screen.getByTestId('h3-approve-btn')).toBeDisabled()
    expect(screen.getByTestId('h3-reject-local-btn')).toBeDisabled()

    // Validation de finding-001 -> déclenche GET anonymized-preview et débloque le gabarit local
    await user.click(screen.getByTestId('finding-validate-finding-001'))

    expect(await screen.findByTestId('h3-anonymized-text')).toHaveTextContent(
      '<HOSTNAME_1>',
    )
    expect(screen.getByTestId('h3-entity-count-badge')).toHaveTextContent('3 entités caviardées')

    // Case non cochée -> envoi externe strictement désactivé, mais refus local actif
    expect(screen.getByTestId('h3-approve-btn')).toBeDisabled()
    expect(screen.getByTestId('h3-reject-local-btn')).toBeEnabled()

    // Coche la case de consentement -> débloque l'approbation externe
    const checkbox = screen.getByTestId('h3-consent-checkbox')
    expect(screen.getByText("J'autorise l'envoi de cette synthèse pseudonymisée")).toBeInTheDocument()
    await user.click(checkbox)
    expect(screen.getByTestId('h3-approve-btn')).toBeEnabled()

    // Test du refus local explicite (ou approbation)
    await user.click(screen.getByTestId('h3-reject-local-btn'))
    await waitFor(() => expect(h3Calls).toHaveLength(1))
    expect(h3Calls[0]?.body).toEqual({ decision: 'reject' })
    expect(await screen.findByTestId('h3-decision-feedback')).toHaveTextContent(
      'génération déterministe locale activée',
    )
  })

  it('désactive toutes les actions H2 et H3 pour un profil viewer en lecture seule', async () => {
    setSessionUser({ userName: 'Observateur', role: 'viewer' })
    renderReviewPage()
    expect(await screen.findByTestId('review-findings-list')).toBeInTheDocument()

    expect(screen.getByTestId('finding-validate-finding-001')).toBeDisabled()
    expect(screen.getByTestId('finding-reject-finding-001')).toBeDisabled()
    expect(screen.getByTestId('h2-proceed-btn')).toBeDisabled()
    expect(screen.getByTestId('h2-reject-btn')).toBeDisabled()
    expect(screen.getByTestId('h3-approve-btn')).toBeDisabled()
    expect(screen.getByTestId('h3-reject-local-btn')).toBeDisabled()
    expect(screen.getByTestId('review-readonly-note')).toBeInTheDocument()
  })
}, 15000)
