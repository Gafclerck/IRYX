import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { resetMockCases, resetMockRunSupervision } from './mocks/handlers'
import { clearAccessToken, setAccessToken, setSessionUser } from '../api/auth-memory'
import { CaseShellLayout } from '../components/layout/CaseShellLayout'
import { RunPage } from '../pages/RunPage'
import { resumeInvestigation } from '../features/run/services/runService'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

describe('Régressions console d’exécution & synchronisation d’état', () => {
  beforeEach(() => {
    setAccessToken('mock-valid-token')
    setSessionUser({ userName: 'Analyste Forensique', role: 'analyst' })
    resetMockCases()
    resetMockRunSupervision()
  })

  afterEach(() => {
    server.resetHandlers()
    clearAccessToken()
  })

  it('désactive Reprendre sur porte humaine waiting_h2, affiche la cause et un lien vers Revue H2/H3', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/investigations', () =>
        HttpResponse.json([
          {
            id: 'run-h2-001',
            case_id: 'case-001',
            status: 'paused',
            current_phase: 'waiting_h2',
            pause_reason: 'Validation des constats requise à la porte H2.',
            validated_plan: {},
            iteration_count: 0,
            error_count: 1,
            started_at: '2026-11-20T09:00:00Z',
            updated_at: '2026-11-20T09:05:00Z',
            phases: [],
          },
        ]),
      ),
      http.get('*/api/v1/cases/:caseId/investigations/:runId', () =>
        HttpResponse.json({
          id: 'run-h2-001',
          case_id: 'case-001',
          status: 'paused',
          current_phase: 'waiting_h2',
          pause_reason: 'Validation des constats requise à la porte H2.',
          validated_plan: {},
          iteration_count: 0,
          error_count: 1,
          started_at: '2026-11-20T09:00:00Z',
          updated_at: '2026-11-20T09:05:00Z',
          phases: [
            {
              id: 'ph-executor',
              investigation_run_id: 'run-h2-001',
              phase_name: 'executor',
              status: 'completed',
              progress: null,
              last_message: null,
              error_message: 'MEMORY.DMP incompatible avec Volatility3',
              duration_ms: 420,
              started_at: '2026-11-20T09:01:00.000Z',
              completed_at: '2026-11-20T09:01:00.420Z',
            },
          ],
        }),
      ),
    )

    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter initialEntries={['/cases/case-001/run']}>
          <Routes>
            <Route element={<CaseShellLayout />}>
              <Route path="/cases/:caseId/run" element={<RunPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByTestId('run-paused-state')).toHaveTextContent(
      'Validation des constats requise à la porte H2.',
    )
    expect(screen.getByTestId('run-paused-gate-h2-link')).toHaveAttribute(
      'href',
      '/cases/case-001/review',
    )
    expect(screen.queryByTestId('run-resume-button')).not.toBeInTheDocument()
    expect(screen.getByTestId('run-partial-failure-banner')).toBeInTheDocument()
    expect(screen.getByTestId('run-last-updated-at')).toHaveTextContent('UTC')

    // Télémétrie honnête : durée en ms (jamais 0 s), jauge non verte à 100 % si progress=null, avertissement visible
    expect(screen.getByTestId('run-agent-elapsed-executor')).toHaveTextContent('420 ms')
    expect(screen.getByTestId('run-agent-progress-executor')).toHaveTextContent('Non communiqué')
    const gaugeBar = screen.getByTestId('run-agent-progress-gauge-executor').firstElementChild
    expect(gaugeBar?.className).not.toContain('bg-success')
    expect(screen.getByTestId('run-agent-diagnostic-executor')).toHaveTextContent(
      'MEMORY.DMP incompatible avec Volatility3',
    )

    // Sidebar et en-tête partagent le même statut PAUSE / EN PAUSE
    expect(screen.getByTestId('sidebar-step-4')).toHaveTextContent('PAUSE')
    expect(screen.getByTestId('run-status-badge')).toHaveTextContent('EN PAUSE')
  })

  it('synchronise le badge sidebar quand la supervision passe de running à paused', async () => {
    let fetchCount = 0
    server.use(
      http.get('*/api/v1/cases/:caseId/investigations', () =>
        HttpResponse.json([
          {
            id: 'run-sync-001',
            case_id: 'case-001',
            status: fetchCount === 0 ? 'running' : 'paused',
            current_phase: fetchCount === 0 ? 'executor' : 'waiting_h2',
            validated_plan: {},
            iteration_count: 0,
            error_count: 0,
            started_at: '2026-11-20T09:00:00Z',
            updated_at: '2026-11-20T09:01:00Z',
            phases: [],
          },
        ]),
      ),
      http.get('*/api/v1/cases/:caseId/investigations/:runId', () => {
        fetchCount += 1
        return HttpResponse.json(
          {
            id: 'run-sync-001',
            case_id: 'case-001',
            status: 'paused',
            current_phase: 'waiting_h2',
            validated_plan: {},
            iteration_count: 0,
            error_count: 0,
            started_at: '2026-11-20T09:00:00Z',
            updated_at: '2026-11-20T09:05:00Z',
            phases: [],
          },
          { headers: { 'Retry-After': '3' } },
        )
      }),
    )

    render(
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter initialEntries={['/cases/case-001/run']}>
          <Routes>
            <Route element={<CaseShellLayout />}>
              <Route path="/cases/:caseId/run" element={<RunPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('run-status-badge')).toHaveTextContent('EN PAUSE')
      expect(screen.getByTestId('sidebar-step-4')).toHaveTextContent('PAUSE')
    })
  })

  it('extrait error.error.message des réponses backend normalisées dans runService', async () => {
    server.use(
      http.post('*/api/v1/cases/:caseId/investigations/:runId/resume', () =>
        HttpResponse.json(
          {
            error: {
              code: 'GATE_ACTION_REQUIRED',
              message: 'Validation humaine requise à la porte H2 avant de poursuivre.',
            },
          },
          { status: 409 },
        ),
      ),
    )

    await expect(resumeInvestigation('case-001', 'run-001')).rejects.toMatchObject({
      status: 409,
      message: 'Validation humaine requise à la porte H2 avant de poursuivre.',
    })
  })
})
