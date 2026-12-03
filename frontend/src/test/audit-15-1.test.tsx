import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setAccessToken, setSessionUser } from '../api/auth-memory'
import { CaseShellLayout } from '../components/layout/CaseShellLayout'
import { Toaster } from '../components/ui'
import { AuditPage } from '../pages/AuditPage'
import { server } from './mocks/server'
import { createDeferred, createTestQueryClient, onMswRequest, setupUser } from './utils/test-utils'

function renderAuditWithShell(initialRoute = '/cases/case-001/audit') {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/cases" element={<div>Liste des enquêtes</div>} />
          <Route path="/cases/:caseId" element={<CaseShellLayout />}>
            <Route index element={<div data-testid="context-stub">Contexte</div>} />
            <Route path="audit" element={<AuditPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
}

function renderStandaloneAuditPage(caseId = 'case-001') {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[`/cases/${caseId}/audit`]}>
        <Routes>
          <Route path="/cases/:caseId/audit" element={<AuditPage />} />
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
}

describe("Story 15.1 - Piste d'audit immuable RBAC", () => {
  let auditRequests: {
    readonly url: string
    readonly offset: string | null
    readonly limit: string | null
  }[]
  let storageSetItem: ReturnType<typeof vi.spyOn>
  let clipboardWriteText: ReturnType<typeof vi.fn>
  let user: ReturnType<typeof setupUser>

  beforeEach(() => {
    user = setupUser()
    setAccessToken('mock-valid-token')

    auditRequests = []
    onMswRequest((captured) => {
      const url = new URL(captured.url)
      if (url.pathname.endsWith('/audit-trail')) {
        auditRequests.push({
          url: url.pathname,
          limit: url.searchParams.get('limit'),
          offset: url.searchParams.get('offset'),
        })
      }
    })

    storageSetItem = vi.spyOn(Storage.prototype, 'setItem')
    clipboardWriteText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: clipboardWriteText },
    })
  })

  it.each([
    ['admin', 'admin@iryx.local', true],
    ['investigator', 'investigator@iryx.local', true],
    ['analyst', 'analyste@iryx.local', false],
    ['viewer', 'viewer@iryx.local', false],
  ])(
    "RBAC barre latérale : rôle %s -> Journal d'audit visible=%s",
    async (role, email, expectedVisible) => {
      setSessionUser({ userName: email, role })
      renderAuditWithShell('/cases/case-001')

      await waitFor(() => {
        expect(screen.getByTestId('sidebar-case-title')).toBeInTheDocument()
      })

      if (expectedVisible) {
        const navItem = screen.getByTestId('sidebar-step-8')
        expect(navItem).toBeInTheDocument()
        expect(navItem).toHaveTextContent("Journal d'audit")
      } else {
        expect(screen.queryByTestId('sidebar-step-8')).not.toBeInTheDocument()
      }
      expect(storageSetItem).not.toHaveBeenCalled()
    },
  )

  it('état 1 (chargement) puis nominal : affiche ordre chronologique, empreinte copiable et aucune édition/suppression', async () => {
    setSessionUser({ userName: 'investigator@iryx.local', role: 'investigator' })
    const pendingAudit = createDeferred<void>()
    server.use(
      http.get('*/api/v1/cases/:caseId/audit-trail', async ({ params }) => {
        await pendingAudit.promise
        const caseId = String(params.caseId)
        return HttpResponse.json({
          items: [
            {
              id: 'audit-001',
              case_id: caseId,
              actor_id: 'admin@iryx.local',
              action: 'case.created',
              target_type: 'case',
              target_id: caseId,
              payload_hash: 'aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff66667777888899990000',
              details: { title: 'Incident Ransomware LockBit v3', status: 'open' },
              created_at: '2026-11-20T08:15:00Z',
            },
            {
              id: 'audit-002',
              case_id: caseId,
              actor_id: 'investigator@iryx.local',
              action: 'evidence.uploaded',
              target_type: 'evidence',
              target_id: 'evi-001',
              payload_hash: '1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              details: { filename: 'Security.evtx', size_bytes: 1048576 },
              created_at: '2026-11-20T08:30:00Z',
            },
            {
              id: 'audit-003',
              case_id: caseId,
              actor_id: 'investigator@iryx.local',
              action: 'gate.h1.approved',
              target_type: 'investigation_run',
              target_id: 'run-plan-001',
              payload_hash: '9999888877776666555544443333222211110000ffffaaabbbbccccddddeeee1',
              details: { decision: 'approve' },
              created_at: '2026-11-20T09:00:00Z',
            },
          ],
          total: 3,
          total_items: 3,
          limit: 100,
          offset: 0,
          has_more: false,
        })
      }),
    )
    renderAuditWithShell('/cases/case-001/audit')

    expect(await screen.findByTestId('audit-loading-state')).toBeInTheDocument()
    pendingAudit.resolve()

    await waitFor(() => {
      expect(screen.getByTestId('audit-table')).toBeInTheDocument()
    })

    const rows = screen.getAllByTestId(/^audit-row-/)
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveAttribute('data-testid', 'audit-row-audit-001')
    expect(rows[1]).toHaveAttribute('data-testid', 'audit-row-audit-002')
    expect(rows[2]).toHaveAttribute('data-testid', 'audit-row-audit-003')

    expect(within(rows[0]!).getByText('case.created')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('evidence.uploaded')).toBeInTheDocument()
    expect(within(rows[2]!).getByText('gate.h1.approved')).toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: /supprimer|modifier|éditer/i }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByTestId('audit-copy-hash-audit-001'))
    expect(clipboardWriteText).toHaveBeenCalledWith(
      'aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff66667777888899990000',
    )
    expect(storageSetItem).not.toHaveBeenCalled()
  })

  it('état 2 (vide) : affiche EmptyState quand aucun événement existe', async () => {
    setSessionUser({ userName: 'admin@iryx.local', role: 'admin' })
    renderStandaloneAuditPage('case-audit-empty')

    await waitFor(() => {
      expect(screen.getByTestId('audit-empty-state')).toBeInTheDocument()
    })
    expect(screen.getByText("Aucun événement d'audit")).toBeInTheDocument()
  })

  it('état 3 (erreur avec réessai) : permet de relancer la requête et charger les événements', async () => {
    setSessionUser({ userName: 'admin@iryx.local', role: 'admin' })
    let shouldFail = true
    server.use(
      http.get('*/api/v1/cases/:caseId/audit-trail', ({ params }) => {
        if (shouldFail) {
          return HttpResponse.json(
            { detail: "Erreur interne lors de la lecture de la piste d'audit." },
            { status: 500 },
          )
        }
        const caseId = String(params.caseId)
        return HttpResponse.json({
          items: [
            {
              id: 'audit-001',
              case_id: caseId,
              actor_id: 'admin@iryx.local',
              action: 'case.created',
              target_type: 'case',
              target_id: caseId,
              payload_hash: 'aaaa1111bbbb2222cccc3333dddd4444eeee5555ffff66667777888899990000',
              details: { title: 'Incident Ransomware LockBit v3' },
              created_at: '2026-11-20T08:15:00Z',
            },
            {
              id: 'audit-002',
              case_id: caseId,
              actor_id: 'investigator@iryx.local',
              action: 'evidence.uploaded',
              target_type: 'evidence',
              target_id: 'evi-001',
              payload_hash: '1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
              details: { filename: 'Security.evtx' },
              created_at: '2026-11-20T08:30:00Z',
            },
            {
              id: 'audit-003',
              case_id: caseId,
              actor_id: 'investigator@iryx.local',
              action: 'gate.h1.approved',
              target_type: 'investigation_run',
              target_id: 'run-plan-001',
              payload_hash: '9999888877776666555544443333222211110000ffffaaabbbbccccddddeeee1',
              details: { decision: 'approve' },
              created_at: '2026-11-20T09:00:00Z',
            },
          ],
          total: 3,
          total_items: 3,
          limit: 100,
          offset: 0,
          has_more: false,
        })
      }),
    )
    renderStandaloneAuditPage('case-001')

    await waitFor(() => {
      expect(screen.getByTestId('audit-error-state')).toBeInTheDocument()
    })

    shouldFail = false
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    await waitFor(() => {
      expect(screen.getByTestId('audit-table')).toBeInTheDocument()
    })
    expect(screen.getAllByTestId(/^audit-row-/)).toHaveLength(3)
  })

  it('état 4 (accès refusé RBAC 403) : bloque /cases/:caseId/audit pour analyst/viewer sans exposer de traces', async () => {
    setSessionUser({ userName: 'analyste@iryx.local', role: 'analyst' })
    renderStandaloneAuditPage('case-audit-forbidden')

    await waitFor(() => {
      expect(screen.getByTestId('audit-forbidden-state')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('audit-table')).not.toBeInTheDocument()
    expect(screen.queryByTestId('audit-detail-drawer')).not.toBeInTheDocument()
  })

  it('inspecte les détails JSON en font-mono dans Radix Sheet et restaure le focus à Escape', async () => {
    setSessionUser({ userName: 'investigator@iryx.local', role: 'investigator' })
    renderStandaloneAuditPage('case-001')

    await waitFor(() => {
      expect(screen.getByTestId('audit-table')).toBeInTheDocument()
    })

    const inspectButton = screen.getByTestId('audit-inspect-audit-002')
    await user.click(inspectButton)

    const drawer = await screen.findByTestId('audit-detail-drawer')
    expect(drawer).toBeInTheDocument()

    const pre = screen.getByTestId('audit-drawer-details-json')
    expect(pre).toHaveClass('font-mono')
    expect(pre.textContent).toContain('"filename": "Security.evtx"')
    expect(pre.textContent).toContain('"size_bytes": 1048576')
    expect(screen.getByTestId('audit-drawer-hash')).toHaveTextContent(
      '1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
    )

    await user.keyboard('{Escape}')

    await waitFor(() => {
      expect(screen.queryByTestId('audit-detail-drawer')).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(document.activeElement).toBe(inspectButton)
    })
  })

  it('filtre les événements du bloc courant par action et recherche puis réinitialise', async () => {
    setSessionUser({ userName: 'admin@iryx.local', role: 'admin' })
    renderStandaloneAuditPage('case-001')

    await waitFor(() => {
      expect(screen.getByTestId('audit-table')).toBeInTheDocument()
    })

    await user.selectOptions(screen.getByTestId('audit-action-select'), 'gate.h1.approved')
    expect(screen.getAllByTestId(/^audit-row-/)).toHaveLength(1)
    expect(screen.getByTestId('audit-row-audit-003')).toBeInTheDocument()

    await user.type(screen.getByTestId('audit-search-input'), 'introuvable')
    expect(screen.getByTestId('audit-filter-empty-state')).toBeInTheDocument()

    await user.click(screen.getByTestId('audit-reset-filters-btn'))
    expect(screen.getAllByTestId(/^audit-row-/)).toHaveLength(3)
  })

  it('paggine côté serveur par blocs de 100 (limit=100, offset, has_more)', async () => {
    setSessionUser({ userName: 'admin@iryx.local', role: 'admin' })
    renderStandaloneAuditPage('case-audit-paginated')

    await waitFor(() => {
      expect(screen.getByTestId('audit-table')).toBeInTheDocument()
    })

    expect(auditRequests[0]).toEqual({
      url: '/api/v1/cases/case-audit-paginated/audit-trail',
      limit: '100',
      offset: '0',
    })
    expect(screen.getAllByTestId(/^audit-row-/)).toHaveLength(100)
    expect(screen.getByTestId('audit-next-page')).toBeEnabled()
    expect(screen.getByTestId('audit-prev-page')).toBeDisabled()

    await user.click(screen.getByTestId('audit-next-page'))

    await waitFor(() => {
      expect(screen.getAllByTestId(/^audit-row-/)).toHaveLength(5)
    })
    expect(auditRequests[1]).toEqual({
      url: '/api/v1/cases/case-audit-paginated/audit-trail',
      limit: '100',
      offset: '100',
    })
    expect(screen.getByTestId('audit-next-page')).toBeDisabled()
    expect(screen.getByTestId('audit-prev-page')).toBeEnabled()
  })
})
