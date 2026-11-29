import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse, delay } from 'msw'
import { server } from './mocks/server'
import { resetMockCases, resetMockEvidences } from './mocks/handlers'
import { EvidencePage } from '../pages/EvidencePage'
import { setAccessToken, clearAccessToken, setSessionUser } from '../api/auth-memory'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

function renderEvidence(initialPath = '/cases/case-001/evidence') {
  const queryClient = createTestQueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/cases/:caseId/evidence" element={<EvidencePage />} />
          <Route path="/cases/:caseId/evidence/:evidenceId" element={<EvidencePage />} />
          <Route
            path="/cases/:caseId/plan"
            element={<div data-testid="plan-route-target">Plan Route</div>}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Story 13.1 — Registre des preuves, Sheet Radix & Lancement réel', () => {
  beforeEach(() => {
    clearAccessToken()
    setAccessToken('mock-access-token-bearer-15min')
    setSessionUser({
      userName: 'analyste@iryx.local',
      organizationName: 'CERT National IRYX',
      role: 'analyst',
    })
    resetMockCases()
    resetMockEvidences()
  })

  afterEach(() => {
    server.resetHandlers()
    vi.restoreAllMocks()
  })

  it('envoie POST /api/v1/cases/{case_id}/investigations au clic sur « Lancer l’analyse » et redirige vers /plan', async () => {
    let postCalled = false
    server.use(
      http.post('*/api/v1/cases/:caseId/investigations', async ({ params }) => {
        postCalled = true
        await delay(50)
        return HttpResponse.json(
          {
            id: 'run-launched-13-1',
            case_id: String(params.caseId),
            status: 'pending',
            current_phase: 'planner',
            created_at: '2026-11-29T00:00:00Z',
          },
          { status: 201 },
        )
      }),
    )

    const user = userEvent.setup()
    renderEvidence()

    const launchBtn = await screen.findByTestId('launch-analysis-btn')
    await waitFor(() => expect(launchBtn).toBeEnabled())

    await user.click(launchBtn)
    expect(postCalled || screen.queryByTestId('plan-route-target') !== null).toBeTruthy()

    await waitFor(() => {
      expect(screen.getByTestId('plan-route-target')).toBeInTheDocument()
    })
    expect(postCalled).toBe(true)
  })

  it('affiche une erreur explicite sans perdre le contexte si POST investigations échoue', async () => {
    server.use(
      http.post('*/api/v1/cases/:caseId/investigations', () =>
        HttpResponse.json({ detail: 'Capacité Planner saturée.' }, { status: 500 }),
      ),
    )

    const user = userEvent.setup()
    renderEvidence()

    const launchBtn = await screen.findByTestId('launch-analysis-btn')
    await waitFor(() => expect(launchBtn).toBeEnabled())

    await user.click(launchBtn)

    const errBanner = await screen.findByTestId('launch-analysis-error')
    expect(errBanner).toHaveTextContent('Capacité Planner saturée.')
    expect(screen.getByTestId('evidence-inventory-table')).toBeInTheDocument()
    expect(screen.queryByTestId('plan-route-target')).not.toBeInTheDocument()
  })
})
