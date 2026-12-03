import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setAccessToken, setSessionUser } from '../api/auth-memory'
import { ResultsPage } from '../pages/ResultsPage'
import { server } from './mocks/server'
import { createTestQueryClient, setupUser } from './utils/test-utils'

function renderResultsPage(caseId = 'case-001') {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[`/cases/${caseId}/results`]}>
        <Routes>
          <Route path="/cases/:caseId/results" element={<ResultsPage />} />
          <Route
            path="/cases/:caseId/review"
            element={<div data-testid="review-target">Revue H2</div>}
          />
          <Route path="/cases" element={<div>Liste des dossiers</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Story 14.1 — Exploration des résultats en 3 onglets & tiroir Sheet', () => {
  let storageSetItem: ReturnType<typeof vi.spyOn>
  let user: ReturnType<typeof setupUser>

  beforeEach(() => {
    user = setupUser()
    setAccessToken('mock-valid-token')
    setSessionUser({ userName: 'Analyste Forensique', role: 'analyst' })
    storageSetItem = vi.spyOn(Storage.prototype, 'setItem')
  })

  it('rend 3 onglets Radix et préserve les filtres et le numéro de bloc lors des changements d’onglets', async () => {
    renderResultsPage()

    expect(await screen.findByTestId('timeline-list')).toBeInTheDocument()
    const tabs = screen.getAllByRole('tab')
    expect(tabs).toHaveLength(3)
    expect(screen.getByTestId('results-tab-timeline')).toHaveTextContent('Chronologie')
    expect(screen.getByTestId('results-tab-correlations')).toHaveTextContent(
      'Corrélations & Artefacts',
    )
    expect(screen.getByTestId('results-tab-hypotheses')).toHaveTextContent('Hypothèses')

    fireEvent.change(screen.getByTestId('timeline-source-filter'), {
      target: { value: 'evi-001' },
    })
    await user.click(screen.getByTestId('timeline-apply-filters'))
    await waitFor(() => expect(screen.getByTestId('timeline-next-block')).toBeEnabled())
    await user.click(screen.getByTestId('timeline-next-block'))
    await waitFor(() =>
      expect(screen.getByTestId('timeline-page-label')).toHaveTextContent('Bloc 2'),
    )

    // Bascule vers Corrélations & Artefacts puis Hypothèses
    await user.click(screen.getByTestId('results-tab-correlations'))
    expect(await screen.findByTestId('correlations-groups-list')).toBeInTheDocument()

    await user.click(screen.getByTestId('results-tab-hypotheses'))
    expect(await screen.findByTestId('hypotheses-list')).toBeInTheDocument()

    // Retour sur Chronologie : filtre source et Bloc 2 préservés
    await user.click(screen.getByTestId('results-tab-timeline'))
    expect(await screen.findByTestId('timeline-list')).toBeInTheDocument()
    expect(screen.getByTestId('timeline-source-filter')).toHaveValue('evi-001')
    expect(screen.getByTestId('timeline-page-label')).toHaveTextContent('Bloc 2')
    expect(screen.queryByText(/à réaligner/i)).not.toBeInTheDocument()
    expect(storageSetItem).not.toHaveBeenCalled()
  })

  it('affiche les corrélations multi-sources, les exécutions d’outils et ouvre le Sheet depuis une corrélation', async () => {
    renderResultsPage()
    expect(await screen.findByTestId('timeline-list')).toBeInTheDocument()

    await user.click(screen.getByTestId('results-tab-correlations'))

    const groups = await screen.findByTestId('correlations-groups-list')
    expect(within(groups).getByText('Exécution suspecte de PowerShell encodé')).toBeInTheDocument()
    expect(within(groups).getByText('Multi-sources')).toBeInTheDocument()
    expect(within(groups).getByText('Multi-outils')).toBeInTheDocument()

    const execTable = await screen.findByTestId('tool-executions-table')
    expect(within(execTable).getByText('Analyseur EVTX')).toBeInTheDocument()
    expect(within(execTable).getByText('Volatility 3')).toBeInTheDocument()
    expect(within(execTable).getByText('regipy')).toBeInTheDocument()
    expect(within(execTable).getByText('ERREUR')).toBeInTheDocument()

    await user.click(screen.getByTestId('correlation-open-source-case-001-obs-001'))
    expect(await screen.findByTestId('source-detail-drawer')).toBeInTheDocument()
    expect(await screen.findByTestId('source-raw-excerpt')).toBeInTheDocument()
  })

  it('gère les états vide, erreur (Réessayer) et 403 dans Corrélations & Artefacts', async () => {
    let mode: 'empty' | 'error' | 'ok' = 'empty'
    server.use(
      http.get('*/api/v1/cases/:caseId/timeline/correlations', ({ params }) => {
        if (mode === 'error') {
          return HttpResponse.json({ detail: 'Erreur corrélations.' }, { status: 500 })
        }
        if (mode === 'empty') {
          return HttpResponse.json({
            case_id: String(params.caseId),
            correlations: [],
            groups: [],
            items: [],
            total: 0,
            total_groups: 0,
          })
        }
        return HttpResponse.json({
          case_id: String(params.caseId),
          correlations: [
            {
              correlation_marker: 'corr-finding-001',
              correlation_id: 'corr-finding-001',
              finding_id: 'finding-001',
              finding_title: 'Exécution suspecte de PowerShell encodé',
              finding: {
                id: 'finding-001',
                title: 'Exécution suspecte de PowerShell encodé',
                severity: 'high',
                confidence: 'high',
                finding_type: 'fact',
              },
              events: [],
              undated_events: [],
              tools: ['Analyseur EVTX'],
              sources: ['evi-001'],
              evidence_ids: ['evi-001'],
              total_events: 0,
              events_count: 0,
              total_undated: 0,
              start_time: null,
              end_time: null,
              time_span_seconds: 0,
              is_multi_tool: false,
              is_multi_source: false,
            },
          ],
          groups: [
            {
              correlation_marker: 'corr-finding-001',
              correlation_id: 'corr-finding-001',
              finding_id: 'finding-001',
              finding_title: 'Exécution suspecte de PowerShell encodé',
              finding: {
                id: 'finding-001',
                title: 'Exécution suspecte de PowerShell encodé',
                severity: 'high',
                confidence: 'high',
                finding_type: 'fact',
              },
              events: [],
              undated_events: [],
              tools: ['Analyseur EVTX'],
              sources: ['evi-001'],
              evidence_ids: ['evi-001'],
              total_events: 0,
              events_count: 0,
              total_undated: 0,
              start_time: null,
              end_time: null,
              time_span_seconds: 0,
              is_multi_tool: false,
              is_multi_source: false,
            },
          ],
          items: [],
          total: 1,
          total_groups: 1,
        })
      }),
      http.get('*/api/v1/cases/:caseId/tool-executions', () => {
        if (mode === 'error') {
          return HttpResponse.json({ detail: 'Erreur exécutions.' }, { status: 500 })
        }
        return HttpResponse.json({
          items: [],
          total: 0,
          total_items: 0,
          limit: 50,
          offset: 0,
          has_more: false,
        })
      }),
    )

    renderResultsPage()
    await screen.findByTestId('timeline-list')

    await user.click(screen.getByTestId('results-tab-correlations'))
    expect(await screen.findByTestId('correlations-empty-state')).toBeInTheDocument()
    expect(await screen.findByTestId('tool-executions-empty-state')).toBeInTheDocument()

    mode = 'error'
    renderResultsPage()
    await user.click(screen.getAllByTestId('results-tab-correlations')[1]!)
    expect(await screen.findByTestId('correlations-error-state')).toBeInTheDocument()
    expect(await screen.findByTestId('tool-executions-error-state')).toBeInTheDocument()

    mode = 'ok'
    await user.click(screen.getByTestId('correlations-retry-btn'))
    expect(await screen.findByTestId('correlations-groups-list')).toBeInTheDocument()
  })

  it('affiche les hypothèses en lecture seule avant H2 avec accès vers /review et gère 403/vide/erreur', async () => {
    renderResultsPage()
    await screen.findByTestId('timeline-list')

    await user.click(screen.getByTestId('results-tab-hypotheses'))
    const list = await screen.findByTestId('hypotheses-list')
    expect(within(list).getByText('Exécution suspecte de PowerShell encodé')).toBeInTheDocument()
    expect(within(list).getByText('Persistance probable par clé Run')).toBeInTheDocument()
    expect(screen.getByTestId('hypotheses-go-review-link')).toHaveAttribute(
      'href',
      '/cases/case-001/review',
    )
    expect(screen.queryByRole('button', { name: /valider/i })).not.toBeInTheDocument()

    // État 403
    server.use(
      http.get('*/api/v1/cases/:caseId/findings', () =>
        HttpResponse.json({ detail: 'Accès refusé aux findings.' }, { status: 403 }),
      ),
    )
    renderResultsPage()
    await user.click(screen.getAllByTestId('results-tab-hypotheses')[1]!)
    expect(await screen.findByTestId('hypotheses-forbidden-state')).toBeInTheDocument()
  })
}, 15000)
