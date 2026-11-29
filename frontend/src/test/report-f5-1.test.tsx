import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { clearAccessToken, setAccessToken } from '../api/auth-memory'
import { ReportPage } from '../pages/ReportPage'
import { MOCK_REPORT_CONTENT, resetMockReport } from './mocks/handlers'
import { server } from './mocks/server'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

function renderReportPage(caseId = 'case-001') {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[`/cases/${caseId}/report`]}>
        <Routes>
          <Route path="/cases/:caseId/report" element={<ReportPage pollIntervalMs={10} />} />
          <Route path="/cases/:caseId/review" element={<div>Revue H2/H3</div>} />
          <Route path="/cases" element={<div>Liste des dossiers</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Story F5.1 / 14.3 - Historique des rapports scellés et prévisualisation', () => {
  let originalFetch: typeof globalThis.fetch
  let simulation: string | null
  let reportRequests: { readonly method: string; readonly pathname: string }[]
  let storageSetItem: ReturnType<typeof vi.spyOn>
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    user = userEvent.setup({ delay: null })
    setAccessToken('mock-valid-token')
    resetMockReport()

    simulation = null
    reportRequests = []
    originalFetch = globalThis.fetch
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const captured = input instanceof Request ? input.clone() : new Request(input, init)
      const url = new URL(captured.url)

      if (url.pathname.includes('/reports')) {
        reportRequests.push({ method: captured.method, pathname: url.pathname })
        if (simulation) {
          const headers = new Headers(captured.headers)
          headers.set('X-Simulation-Report', simulation)
          return originalFetch(new Request(captured, { headers }))
        }
      }
      return originalFetch(input, init)
    }) as typeof fetch

    storageSetItem = vi.spyOn(Storage.prototype, 'setItem')
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
    server.resetHandlers()
    resetMockReport()
    clearAccessToken()
  })

  it('affiche l’historique des versions, sélectionne une version à prévisualiser et respecte V1 sans stockage local', async () => {
    renderReportPage()

    const table = await screen.findByTestId('report-history-table')
    expect(within(table).getByText('v2')).toBeInTheDocument()
    expect(within(table).getByText('v1')).toBeInTheDocument()

    const preview = await screen.findByTestId('report-preview')
    const content = within(preview).getByTestId('report-content')
    expect(content.textContent).toBe(MOCK_REPORT_CONTENT)
    expect(preview).toHaveClass('bg-surface')
    expect(content).toHaveClass('text-primary')

    // Sélectionne la version 1 (JSON)
    await user.click(screen.getByTestId('report-select-version-case-001-rep-001'))
    expect(within(screen.getByTestId('report-preview')).getByTestId('report-format')).toHaveTextContent(
      'json',
    )
    expect(within(screen.getByTestId('report-preview')).getByTestId('report-content')).toHaveTextContent(
      'Rapport structuré JSON scellé.',
    )

    expect(
      reportRequests.some((r) => r.method === 'GET' && r.pathname.endsWith('/reports')),
    ).toBe(true)
    expect(screen.queryByText(/à réaligner/i)).not.toBeInTheDocument()
    expect(storageSetItem).not.toHaveBeenCalled()
  })

  it('affiche l’état vide avec lien vers la revue H2/H3', async () => {
    simulation = 'empty'
    renderReportPage()

    expect(await screen.findByTestId('report-empty-state')).toBeInTheDocument()
    expect(screen.getByTestId('report-empty-go-review')).toHaveAttribute(
      'href',
      '/cases/case-001/review',
    )
  })

  it('affiche l’état en cours de génération (draft) puis bascule en état prêt après scrutation', async () => {
    renderReportPage('case-report-generating')

    expect(await screen.findByTestId('report-generating-state')).toHaveTextContent(
      'Compilation et scellement du rapport en cours...',
    )
    expect(await screen.findByTestId('report-preview', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('masque le rapport en cas accès refusé (403)', async () => {
    simulation = 'forbidden'
    renderReportPage()

    expect(await screen.findByTestId('report-forbidden-state')).toBeInTheDocument()
    expect(screen.queryByTestId('report-preview')).not.toBeInTheDocument()
    expect(screen.queryByTestId('report-history-table')).not.toBeInTheDocument()
  })

  it('affiche une erreur serveur avec une action Réessayer', async () => {
    simulation = 'server-error'
    renderReportPage()

    const error = await screen.findByTestId('report-error-state')
    expect(within(error).getByTestId('report-error-message')).toHaveTextContent(
      'Échec de la consultation des rapports.',
    )
    expect(within(error).getByTestId('report-retry')).toHaveTextContent('Réessayer')

    simulation = null
    await user.click(within(error).getByTestId('report-retry'))
    expect(await screen.findByTestId('report-preview')).toBeInTheDocument()
  })

  it('arrête la scrutation après une coupure prolongée (DP-05) et propose Réessayer la connexion', async () => {
    simulation = 'network-error'
    renderReportPage()

    const cutoff = await screen.findByTestId('report-network-cutoff', {}, { timeout: 3000 })
    expect(within(cutoff).getByTestId('report-retry-connection')).toHaveTextContent(
      'Réessayer la connexion',
    )

    const attempts = reportRequests.filter((r) => r.pathname.endsWith('/reports')).length
    expect(attempts).toBeGreaterThanOrEqual(3)
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(reportRequests.filter((r) => r.pathname.endsWith('/reports')).length).toBe(attempts)
  })

  it('restitue un statut non répertorié avec son code brut et désactive le téléchargement', async () => {
    simulation = 'unknown-status'
    renderReportPage()

    const unknown = await screen.findByTestId('report-unknown-state')
    expect(within(unknown).getByTestId('report-unknown-label')).toHaveTextContent(
      'État inconnu (unrecognized_state_code)',
    )
    expect(screen.getByTestId('report-download-button')).toBeDisabled()
  })

  it('arrête toute scrutation au départ de la page', async () => {
    const view = renderReportPage('case-report-generating')
    await screen.findByTestId('report-generating-state')

    const attemptsBeforeUnmount = reportRequests.length
    view.unmount()
    await new Promise((resolve) => setTimeout(resolve, 80))

    await waitFor(() => {
      expect(reportRequests.length).toBe(attemptsBeforeUnmount)
    })
  })
})
