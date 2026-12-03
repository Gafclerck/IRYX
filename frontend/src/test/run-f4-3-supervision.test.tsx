import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { setAccessToken, setSessionUser } from '../api/auth-memory'
import { RunPage } from '../pages/RunPage'
import { useRunSupervision } from '../features/run/hooks/useRunSupervision'
import { createTestQueryClient, onMswRequest, setupUser } from './utils/test-utils'

function renderRunPage(caseId = 'case-001') {
  const queryClient = createTestQueryClient()
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/cases/${caseId}/run`]}>
        <Routes>
          <Route path="/cases/:caseId/run" element={<RunPage />} />
          <Route path="/cases/:caseId/results" element={<div>Résultats</div>} />
          <Route path="/cases" element={<div>Liste des dossiers</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function renderUseRunSupervision(caseId: string, pollIntervalMs = 5) {
  const queryClient = createTestQueryClient()
  return renderHook(() => useRunSupervision({ caseId, pollIntervalMs }), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
}

const AGENT_KEYS = ['planner', 'executor', 'analyst', 'verifier', 'correlator', 'reporter'] as const

describe('Story F4.3 - Console de supervision temps réel de l’orchestration', () => {
  let detailCalls: number
  let resumeCalls: number

  beforeEach(() => {
    setAccessToken('mock-valid-token')
    setSessionUser({ userName: 'Analyste Forensique', role: 'analyst' })

    detailCalls = 0
    resumeCalls = 0
    onMswRequest((captured) => {
      const url = captured.url
      if (captured.method === 'GET' && url.includes('/investigations/') && !url.includes('/plan')) {
        detailCalls += 1
      }
      if (captured.method === 'POST' && url.includes('/resume')) resumeCalls += 1
    })
  })

  it('affiche les cartes d’agents dérivées du contrat et un journal UTC mono en lecture seule', async () => {
    renderRunPage()

    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent('EN COURS')
    for (const key of AGENT_KEYS) {
      expect(screen.getByTestId(`run-agent-card-${key}`)).toBeInTheDocument()
    }
    expect(screen.getByTestId('run-agent-status-planner')).toHaveTextContent('TERMINÉ')
    expect(screen.getByTestId('run-agent-elapsed-planner')).toHaveTextContent('2 min')
    expect(screen.getByTestId('run-agent-status-executor')).toHaveTextContent('EN COURS')
    expect(screen.getByTestId('run-agent-status-correlator')).toHaveTextContent('En attente')

    // Champs non exposés par PhaseOut : libellé métier neutre sans valeur inventée ni jargon interne.
    expect(screen.getByTestId('run-agent-progress-executor')).toHaveTextContent('Non communiqué')
    expect(screen.getByTestId('run-agent-message-executor')).toHaveTextContent('Non communiqué')

    const log = screen.getByTestId('run-activity-log')
    expect(log).toHaveClass('font-mono')
    expect(log).toHaveTextContent('Lecture seule')
    expect(screen.getByTestId('run-activity-entries')).toBeInTheDocument()
    expect(log).toHaveTextContent(/2026-11-20T09:02:00\.000Z \(UTC\)/)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

    // Filtre par agent sur le journal UTC
    expect(screen.getByTestId('run-activity-filter-all')).toBeInTheDocument()
    expect(screen.getByTestId('run-activity-filter-planner')).toBeInTheDocument()

    // Aucune commande morte (Suspendre, Annuler ou Reprendre hors pause technique).
    expect(screen.queryByTestId('run-pause-button')).not.toBeInTheDocument()
    expect(screen.queryByTestId('run-resume-button')).not.toBeInTheDocument()
    expect(screen.queryByTestId('run-cancel-button')).not.toBeInTheDocument()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
  })

  it('filtre le journal d’activité UTC par agent sélectionné', async () => {
    const user = setupUser()
    renderRunPage()

    expect(await screen.findByTestId('run-activity-entries')).toBeInTheDocument()
    await user.click(screen.getByTestId('run-activity-filter-planner'))
    const entriesText = screen.getByTestId('run-activity-entries').textContent ?? ''
    expect(entriesText).toContain('Planner')
    expect(entriesText).not.toContain('Executor — Démarrage')

    await user.click(screen.getByTestId('run-activity-filter-all'))
    expect(screen.getByTestId('run-activity-entries').textContent ?? '').toContain('Executor')
  })

  it('affiche l’attente des agents et l’initialisation du flux quand aucune session n’existe', async () => {
    renderRunPage('case-plan-pending')

    expect(await screen.findByTestId('run-waiting-state')).toBeInTheDocument()
    expect(screen.getByTestId('run-activity-empty')).toHaveTextContent(
      "Initialisation du flux d'activité...",
    )
    for (const key of AGENT_KEYS) {
      expect(screen.getByTestId(`run-agent-status-${key}`)).toHaveTextContent('EN ATTENTE')
    }
  })

  it('signale un agent en échec sans interrompre les autres agents', async () => {
    renderRunPage('case-run-partial')

    expect(await screen.findByTestId('run-partial-failure-banner')).toBeInTheDocument()
    expect(screen.getByTestId('run-agent-failed-icon-executor')).toBeInTheDocument()
    const executorStatus = screen.getByTestId('run-agent-status-executor')
    expect(executorStatus).toHaveTextContent('ÉCHEC')
    expect(executorStatus.className).toContain('border-critical')
    expect(executorStatus.className).toContain('text-primary')
    expect(screen.getByTestId('run-agent-diagnostic-executor')).toHaveTextContent('Non communiqué')
    expect(screen.queryByTestId('run-agent-retry-executor')).not.toBeInTheDocument()
    expect(screen.getByTestId('run-agent-status-analyst')).toHaveTextContent('EN COURS')
  })

  it('arrête la scrutation à l’état terminé et met en avant les résultats', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderRunPage('case-run-completed')

    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent('TERMINÉ')
    expect(screen.getByTestId('run-see-results-link')).toHaveTextContent('Voir les résultats')
    expect(screen.getByTestId('run-see-results-link')).toHaveAttribute(
      'href',
      '/cases/case-run-completed/results',
    )

    const callsAtTerminalState = detailCalls
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(detailCalls).toBe(callsAtTerminalState)
  })

  it('restitue une session annulée proprement sans exposer de jargon interne', async () => {
    renderRunPage('case-run-canceled')

    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent('ANNULÉ')
    expect(screen.getByTestId('run-canceled-state')).toHaveTextContent('Session annulée')
  })

  it('appelle la route de reprise contractuelle uniquement depuis l’état en pause', async () => {
    const user = setupUser()
    renderRunPage('case-run-paused')

    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent('EN PAUSE')
    expect(screen.getByTestId('run-resume-button')).toBeEnabled()
    expect(screen.queryByTestId('run-pause-button')).not.toBeInTheDocument()

    await user.click(screen.getByTestId('run-resume-button'))

    await waitFor(() => expect(resumeCalls).toBe(1))
    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent('EN COURS')
    expect(screen.getByTestId('run-control-outcome')).toHaveTextContent('Session reprise.')
  })

  it('arrête la scrutation après une coupure prolongée', async () => {
    server.use(http.get('*/api/v1/cases/:caseId/investigations/:runId', () => HttpResponse.error()))

    const { result, unmount } = renderUseRunSupervision('case-001')

    await waitFor(() => expect(result.current.isNetworkCutoff).toBe(true), { timeout: 3000 })
    expect(result.current.state).toBe('networkCutoff')
    expect(result.current.errorMessage).toMatch(/Connexion interrompue/i)
    unmount()
  })

  it('affiche l’erreur de consultation avec un bouton « Réessayer »', async () => {
    renderRunPage('case-run-error')

    expect(await screen.findByTestId('run-error-state')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(screen.getByTestId('run-retry-button')).toBeInTheDocument()
  })

  it('bloque l’accès refusé (403) puis redirige vers les dossiers', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderRunPage('case-forbidden')

    expect(await screen.findByTestId('run-forbidden-state')).toBeInTheDocument()
    expect(screen.getByTestId('run-forbidden-back-to-cases')).toHaveAttribute('href', '/cases')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200)
    })
    expect(await screen.findByText('Liste des dossiers')).toBeInTheDocument()
  })

  it('restitue un statut inconnu avec son code brut sans activer les commandes', async () => {
    renderRunPage('case-run-unknown')

    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent(
      'État inconnu (unrecognized_run_code)',
    )
    expect(screen.getByTestId('run-unknown-state')).toBeInTheDocument()
    expect(screen.queryByTestId('run-control-actions')).not.toBeInTheDocument()
  })

  it('arrête la scrutation à l’état terminal et au départ de la page', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let localDetailCalls = 0
    server.use(
      http.get('*/api/v1/cases/:caseId/investigations/:runId', () => {
        localDetailCalls += 1
        return HttpResponse.json(
          {
            id: 'run-plan-001',
            case_id: 'case-001',
            status: 'completed',
            current_phase: 'reporting',
            validated_plan: {},
            iteration_count: 0,
            error_count: 0,
            started_at: '2026-11-20T09:00:00Z',
            updated_at: '2026-11-20T09:12:00Z',
            phases: [],
          },
          { headers: { 'Retry-After': '3' } },
        )
      }),
    )

    const { result, unmount } = renderUseRunSupervision('case-001')

    await waitFor(() => expect(result.current.state).toBe('completed'))
    const callsAtTerminalState = localDetailCalls
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    expect(localDetailCalls).toBe(callsAtTerminalState)

    unmount()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50)
    })
    expect(localDetailCalls).toBe(callsAtTerminalState)
  })

  it('réaligne une phase active obsolète en ÉCHEC si la session est en ÉCHEC et plafonne les jauges partielles', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/investigations/:runId', () =>
        HttpResponse.json({
          id: 'run-plan-001',
          case_id: 'case-001',
          status: 'failed',
          current_phase: 'analyst',
          validated_plan: {},
          iteration_count: 0,
          error_count: 2,
          started_at: '2026-11-20T09:00:00Z',
          updated_at: '2026-11-20T09:05:00Z',
          phases: [
            {
              id: 'ph-triage',
              investigation_run_id: 'run-plan-001',
              phase_name: 'triage',
              status: 'completed',
              progress: 100,
              last_message: 'Qualification terminée.',
              started_at: '2026-11-20T09:00:00Z',
              completed_at: '2026-11-20T09:00:01Z',
            },
            {
              id: 'ph-exec',
              investigation_run_id: 'run-plan-001',
              phase_name: 'executor',
              status: 'completed',
              progress: 100,
              last_message: '3/5 outils exécutés (2 erreurs)',
              started_at: '2026-11-20T09:00:01Z',
              completed_at: '2026-11-20T09:04:00Z',
            },
            {
              id: 'ph-analyst',
              investigation_run_id: 'run-plan-001',
              phase_name: 'analyst',
              status: 'active',
              progress: 0,
              started_at: '2026-11-20T09:04:00Z',
              completed_at: null,
            },
          ],
        }),
      ),
    )

    renderRunPage()

    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent('ÉCHEC')
    // Analyst ne doit jamais rester affiché "EN COURS" si la session est en "ÉCHEC"
    expect(screen.getByTestId('run-agent-status-analyst')).toHaveTextContent('ÉCHEC')
    // Executor avec erreurs partielles ne doit pas afficher "100 %" plein trompeur
    expect(screen.getByTestId('run-agent-progress-executor')).toHaveTextContent('90 % (partiel)')
    // "Triage" est regroupé sous "Orchestrateur" et non comme un filtre d'agent factice
    expect(screen.queryByTestId('run-activity-filter-triage')).not.toBeInTheDocument()
    expect(screen.getByTestId('run-activity-filter-orchestrateur')).toBeInTheDocument()
  })

  it('passe la carte Corrélateur à TERMINÉ dès que le Verifier a terminé', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/investigations/:runId', () =>
        HttpResponse.json({
          id: 'run-plan-001',
          case_id: 'case-001',
          status: 'paused',
          current_phase: 'waiting_h2',
          validated_plan: {},
          iteration_count: 0,
          error_count: 0,
          started_at: '2026-11-20T09:00:00Z',
          updated_at: '2026-11-20T09:06:00Z',
          phases: [
            {
              id: 'ph-verif',
              investigation_run_id: 'run-plan-001',
              phase_name: 'verifier',
              status: 'completed',
              progress: 100,
              last_message: '2 constats vérifiés.',
              started_at: '2026-11-20T09:05:00Z',
              completed_at: '2026-11-20T09:05:02Z',
            },
          ],
        }),
      ),
    )

    renderRunPage()

    expect(await screen.findByTestId('run-status-badge')).toHaveTextContent('EN PAUSE')
    expect(screen.getByTestId('run-agent-status-correlator')).toHaveTextContent('TERMINÉ')
    expect(screen.getByTestId('run-agent-progress-correlator')).toHaveTextContent('100 %')
  })
})
