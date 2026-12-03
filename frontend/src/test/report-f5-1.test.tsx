import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setAccessToken } from '../api/auth-memory'
import { ReportPage } from '../pages/ReportPage'
import { MOCK_REPORT_CONTENT } from './mocks/handlers'
import { server } from './mocks/server'
import { createTestQueryClient, onMswRequest, setupUser } from './utils/test-utils'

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
  let reportRequests: { readonly method: string; readonly pathname: string }[]
  let storageSetItem: ReturnType<typeof vi.spyOn>
  let user: ReturnType<typeof setupUser>

  beforeEach(() => {
    user = setupUser()
    setAccessToken('mock-valid-token')
    reportRequests = []
    onMswRequest((captured) => {
      const url = new URL(captured.url)
      if (url.pathname.includes('/reports')) {
        reportRequests.push({ method: captured.method, pathname: url.pathname })
      }
    })
    storageSetItem = vi.spyOn(Storage.prototype, 'setItem')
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
    expect(
      within(screen.getByTestId('report-preview')).getByTestId('report-format'),
    ).toHaveTextContent('json')
    expect(
      within(screen.getByTestId('report-preview')).getByTestId('report-content'),
    ).toHaveTextContent('Rapport structuré JSON scellé.')

    expect(reportRequests.some((r) => r.method === 'GET' && r.pathname.endsWith('/reports'))).toBe(
      true,
    )
    expect(screen.queryByText(/à réaligner/i)).not.toBeInTheDocument()
    expect(storageSetItem).not.toHaveBeenCalled()
  })

  it('affiche l’état vide avec lien vers la revue H2/H3', async () => {
    renderReportPage('case-report-empty')

    expect(await screen.findByTestId('report-empty-state')).toBeInTheDocument()
    expect(screen.getByTestId('report-empty-go-review')).toHaveAttribute(
      'href',
      '/cases/case-report-empty/review',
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
    renderReportPage('case-report-forbidden')

    expect(await screen.findByTestId('report-forbidden-state')).toBeInTheDocument()
    expect(screen.queryByTestId('report-preview')).not.toBeInTheDocument()
    expect(screen.queryByTestId('report-history-table')).not.toBeInTheDocument()
  })

  it('affiche une erreur serveur avec une action Réessayer', async () => {
    let shouldFail = true
    server.use(
      http.get('*/api/v1/cases/:caseId/reports', () => {
        if (shouldFail) {
          return HttpResponse.json(
            { detail: 'Échec de la consultation des rapports.' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          items: [
            {
              id: 'case-001-rep-002',
              case_id: 'case-001',
              generation_id: 'gen-002',
              format: 'markdown',
              version: 2,
              status: 'validated',
              sha256: 'abc123',
              content: MOCK_REPORT_CONTENT,
              created_at: '2026-11-29T00:00:00Z',
            },
          ],
          total: 1,
          total_items: 1,
          limit: 50,
          offset: 0,
          has_more: false,
        })
      }),
    )
    renderReportPage()

    const error = await screen.findByTestId('report-error-state')
    expect(within(error).getByTestId('report-error-message')).toHaveTextContent(
      'Échec de la consultation des rapports.',
    )
    expect(within(error).getByTestId('report-retry')).toHaveTextContent('Réessayer')

    shouldFail = false
    await user.click(within(error).getByTestId('report-retry'))
    expect(await screen.findByTestId('report-preview')).toBeInTheDocument()
  })

  it('arrête la scrutation après une coupure prolongée (DP-05) et propose Réessayer la connexion', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderReportPage('case-report-network-error')

    const cutoff = await screen.findByTestId('report-network-cutoff', {}, { timeout: 3000 })
    expect(within(cutoff).getByTestId('report-retry-connection')).toHaveTextContent(
      'Réessayer la connexion',
    )

    const attempts = reportRequests.filter((r) => r.pathname.endsWith('/reports')).length
    expect(attempts).toBeGreaterThanOrEqual(3)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })
    expect(reportRequests.filter((r) => r.pathname.endsWith('/reports')).length).toBe(attempts)
  })

  it('restitue un statut non répertorié avec son code brut et désactive le téléchargement', async () => {
    renderReportPage('case-report-unknown')

    const unknown = await screen.findByTestId('report-unknown-state')
    expect(within(unknown).getByTestId('report-unknown-label')).toHaveTextContent(
      'État inconnu (unrecognized_state_code)',
    )
    expect(screen.getByTestId('report-download-button')).toBeDisabled()
  })

  it('arrête toute scrutation au départ de la page', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const view = renderReportPage('case-report-generating')
    await screen.findByTestId('report-generating-state')

    const attemptsBeforeUnmount = reportRequests.length
    view.unmount()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100)
    })

    expect(reportRequests.length).toBe(attemptsBeforeUnmount)
  })
})
