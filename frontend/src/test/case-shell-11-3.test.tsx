import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { CaseShellLayout } from '../components/layout/CaseShellLayout'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { setAccessToken, setSessionUser } from '../api/auth-memory'
import { Toaster } from '../components/ui'
import { createTestQueryClient } from './utils/test-utils'

function ChildProbe({ label }: { readonly label: string }) {
  const shell = useCaseShellContext()
  return (
    <div data-testid="child-probe">
      {label}:{shell?.caseData.id}:{shell?.isReadOnly ? 'ro' : 'rw'}
    </div>
  )
}

function renderCaseShell(initialRoute: string) {
  const queryClient = createTestQueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/cases" element={<div data-testid="cases-page">Enquêtes</div>} />
          <Route path="/cases/:caseId" element={<CaseShellLayout />}>
            <Route index element={<ChildProbe label="context" />} />
            <Route path="evidence" element={<ChildProbe label="evidence" />} />
            <Route path="plan" element={<ChildProbe label="plan" />} />
            <Route path="run" element={<ChildProbe label="run" />} />
            <Route path="results" element={<ChildProbe label="results" />} />
            <Route path="review" element={<ChildProbe label="review" />} />
            <Route path="report" element={<ChildProbe label="report" />} />
          </Route>
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
}

describe('Story 11.3 : CaseShellLayout imbriqué et barre latérale dynamique', () => {
  beforeEach(() => {
    setAccessToken('valid-token')
  })

  it('surligne /run (Agents) et /report (Rapports) comme entrées distinctes actives', async () => {
    const { unmount } = renderCaseShell('/cases/case-001/run')

    await waitFor(() => {
      expect(screen.getByTestId('child-probe')).toHaveTextContent('run:case-001:rw')
    })

    const caseShell = screen.getByTestId('case-shell-layout')
    expect(caseShell.className).toContain('md:overflow-hidden')
    const caseSidebar = screen.getByTestId('case-sidebar')
    expect(caseSidebar.className).toContain('md:h-full')
    expect(caseSidebar.className).toContain('md:overflow-y-auto')

    const runStep = screen.getByTestId('sidebar-step-4')
    expect(runStep).toHaveTextContent(/Agents/i)
    expect(runStep).toHaveAttribute('aria-current', 'page')
    expect(runStep.className).toContain('text-primary-text')
    expect(screen.getByTestId('sidebar-step-3')).not.toHaveAttribute('aria-current', 'page')

    unmount()
    renderCaseShell('/cases/case-001/report')
    await waitFor(() => {
      expect(screen.getByTestId('child-probe')).toHaveTextContent('report:case-001:rw')
    })
    const reportStep = screen.getByTestId('sidebar-step-7')
    expect(reportStep).toHaveTextContent(/Rapports/i)
    expect(reportStep).toHaveAttribute('aria-current', 'page')
    expect(screen.getByTestId('sidebar-step-6')).not.toHaveAttribute('aria-current', 'page')
  })

  it('propage isReadOnly pour un profil viewer', async () => {
    setSessionUser({ userName: 'lecteur@iryx.local', role: 'viewer' })
    renderCaseShell('/cases/case-001/plan')

    await waitFor(() => {
      expect(screen.getByTestId('child-probe')).toHaveTextContent('plan:case-001:ro')
    })
  })

  it('bloque strictement <Outlet /> sur HTTP 403 et affiche ForbiddenState + Toast', async () => {
    renderCaseShell('/cases/case-forbidden/run')

    await waitFor(() => {
      expect(screen.getByTestId('case-forbidden-state')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('child-probe')).not.toBeInTheDocument()
    expect(screen.getByTestId('forbidden-notification')).toBeInTheDocument()
  })

  it('bloque strictement <Outlet /> sur HTTP 404 avec écran neutre sans fuite de données', async () => {
    renderCaseShell('/cases/case-not-found/results')

    await waitFor(() => {
      expect(screen.getByTestId('case-not-found-state')).toBeInTheDocument()
    })
    expect(screen.queryByTestId('child-probe')).not.toBeInTheDocument()
    expect(screen.getByText('Dossier introuvable')).toBeInTheDocument()
  })
})
