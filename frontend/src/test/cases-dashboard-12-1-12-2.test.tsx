import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { resetMockCases } from './mocks/handlers'
import { AppShellLayout } from '../components/layout/AppShellLayout'
import { CasesPage } from '../pages/CasesPage'
import { Toaster, clearToasts } from '../components/ui'
import { clearAccessToken, setAccessToken } from '../api/auth-memory'

function renderCasesWithShell() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/cases']}>
        <Routes>
          <Route element={<AppShellLayout />}>
            <Route path="/cases" element={<CasesPage />} />
            <Route
              path="/cases/:caseId"
              element={<div data-testid="case-dest">Dossier créé</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
}

describe('Stories 12.1 & 12.2 : Tableau de bord KPI, filtres/tri, état vide 0 dossier et création org', () => {
  beforeEach(() => {
    clearAccessToken()
    clearToasts()
    resetMockCases()
    setAccessToken('valid-token')
  })

  afterEach(() => {
    cleanup()
    clearToasts()
    clearAccessToken()
    resetMockCases()
  })

  it('affiche les 4 cartes KPI et filtre/trie les enquêtes en revenant à la page 1', async () => {
    const user = userEvent.setup({ delay: null })
    renderCasesWithShell()

    await waitFor(() => {
      expect(screen.getByTestId('kpi-total')).toHaveTextContent('25')
    })

    // Passage en page 2 puis application du filtre statut 'closed' -> retour page 1
    await user.click(screen.getByTestId('pagination-next'))
    await waitFor(() => {
      expect(screen.getByTestId('pagination-page-indicator')).toHaveTextContent('Page 2')
    })

    await user.click(screen.getByTestId('filter-status-closed'))
    await waitFor(() => {
      expect(screen.getByTestId('pagination-page-indicator')).toHaveTextContent('Page 1')
      expect(screen.getAllByTestId('case-status-closed').length).toBeGreaterThan(0)
    })
    expect(screen.queryByTestId('case-status-open')).not.toBeInTheDocument()

    // Tri par titre A–Z
    await user.click(screen.getByTestId('filter-status-all'))
    await user.click(screen.getByTestId('cases-sort-select'))
    await user.click(await screen.findByRole('option', { name: 'Titre A–Z' }))

    await waitFor(() => {
      expect(screen.getByTestId('cases-table-body')).toBeInTheDocument()
    })
  })

  it('autorise la création depuis le CTA de l’état vide (total === 0) via POST /organizations/{org_id}/cases', async () => {
    const user = userEvent.setup({ delay: null })
    let calledOrgEndpoint = false

    server.use(
      http.get('*/api/v1/organizations/org-001/cases', () =>
        HttpResponse.json({
          items: [],
          total: 0,
          total_items: 0,
          limit: 10,
          offset: 0,
          has_more: false,
        }),
      ),
      http.post('*/api/v1/organizations/org-001/cases', async ({ request }) => {
        calledOrgEndpoint = true
        const body = (await request.json()) as { title: string; description: string }
        return HttpResponse.json(
          {
            id: 'case-org-created-1',
            organization_id: 'org-001',
            title: body.title,
            description: body.description,
            status: 'open',
            created_by: 'analyste@iryx.local',
            created_at: '2026-11-29T00:00:00Z',
            updated_at: '2026-11-29T00:00:00Z',
            evidence_count: 0,
          },
          { status: 201 },
        )
      }),
    )

    renderCasesWithShell()

    await waitFor(() => {
      expect(screen.getByTestId('empty-create-case-btn')).toBeInTheDocument()
    })
    await user.click(screen.getByTestId('empty-create-case-btn'))

    await user.type(screen.getByLabelText(/Titre du dossier/i), 'Enquête créée sur org-001')
    await user.type(screen.getByLabelText(/Systèmes concernés/i), 'AD Principal')
    await user.type(screen.getByLabelText(/Description factuelle/i), 'Incident initial')
    await user.click(screen.getByTestId('create-case-submit-button'))

    await waitFor(() => {
      expect(calledOrgEndpoint).toBe(true)
      expect(screen.getByTestId('case-dest')).toBeInTheDocument()
    })
  })

  it('recharge les dossiers filtrés lorsque l’utilisateur change d’organisation active', async () => {
    const user = userEvent.setup({ delay: null })
    server.use(
      http.get('*/api/v1/organizations', () =>
        HttpResponse.json({
          items: [
            {
              id: 'org-001',
              name: 'CERT National',
              created_at: '2026-11-01T00:00:00Z',
              updated_at: '2026-11-20T00:00:00Z',
            },
            {
              id: 'org-002',
              name: 'SOC Financier',
              created_at: '2026-11-05T00:00:00Z',
              updated_at: '2026-11-20T00:00:00Z',
            },
          ],
          total: 2,
          total_items: 2,
          limit: 50,
          offset: 0,
          has_more: false,
        }),
      ),
      http.get('*/api/v1/organizations/org-002/cases', () =>
        HttpResponse.json({
          items: [
            {
              id: 'case-org2-001',
              organization_id: 'org-002',
              title: 'Fraude virement SWIFT',
              description: 'Analyse journaux SWIFT',
              status: 'open',
              created_by: 'analyste@iryx.local',
              created_at: '2026-11-25T10:00:00Z',
              updated_at: '2026-11-25T11:00:00Z',
              evidence_count: 1,
            },
          ],
          total: 1,
          total_items: 1,
          limit: 10,
          offset: 0,
          has_more: false,
        }),
      ),
    )

    renderCasesWithShell()

    await waitFor(() => {
      expect(screen.getByTestId('kpi-total')).toHaveTextContent('25')
    })

    await user.click(screen.getByTestId('org-select-trigger'))
    await user.click(await screen.findByText('SOC Financier'))

    await waitFor(() => {
      expect(screen.getByTestId('kpi-total')).toHaveTextContent('1')
      expect(screen.getByText('Fraude virement SWIFT')).toBeInTheDocument()
    })
  })
})
