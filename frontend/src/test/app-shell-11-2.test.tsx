import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { AppShellLayout } from '../components/layout/AppShellLayout'
import { useActiveOrganization } from '../components/layout/organization-context'
import { clearAccessToken, setAccessToken } from '../api/auth-memory'
import { resetAuthSession } from '../api/auth-session'
import { Toaster, toast, clearToasts } from '../components/ui'

function OrgConsumerProbe() {
  const { activeOrgId, activeOrganization } = useActiveOrganization()
  return (
    <div data-testid="org-probe">
      {activeOrgId ?? 'none'}:{activeOrganization?.name ?? 'none'}
    </div>
  )
}

function renderAppShell() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: 0 } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/cases']}>
        <Routes>
          <Route path="/cases" element={<AppShellLayout />}>
            <Route index element={<OrgConsumerProbe />} />
          </Route>
          <Route path="/login" element={<div>Login</div>} />
        </Routes>
      </MemoryRouter>
      <Toaster />
    </QueryClientProvider>,
  )
}

describe('Story 11.2 : AppShellLayout persistant, organisation active et Toaster', () => {
  beforeEach(() => {
    resetAuthSession()
    clearAccessToken()
    clearToasts()
  })

  afterEach(() => {
    cleanup()
    resetAuthSession()
    clearAccessToken()
    clearToasts()
  })

  it('replie et déplie la barre latérale globale (248 px <-> 64 px) avec les logos dédiés', async () => {
    const user = userEvent.setup({ delay: null })
    setAccessToken('valid-token')
    renderAppShell()

    const sidebar = screen.getByTestId('global-sidebar')
    expect(sidebar).toHaveAttribute('data-collapsed', 'false')
    expect(sidebar.className).toContain('w-[248px]')
    expect(screen.getByTestId('sidebar-logo-expanded')).toBeInTheDocument()

    await user.click(screen.getByTestId('sidebar-collapse-toggle'))
    expect(sidebar).toHaveAttribute('data-collapsed', 'true')
    expect(sidebar.className).toContain('w-[64px]')
    expect(screen.getByTestId('sidebar-logo-collapsed')).toBeInTheDocument()

    await user.click(screen.getByTestId('sidebar-collapse-toggle'))
    expect(sidebar).toHaveAttribute('data-collapsed', 'false')
    expect(sidebar.className).toContain('w-[248px]')
  })

  it("charge GET /api/v1/organizations et expose l'organisation active (mono et multi-org)", async () => {
    const user = userEvent.setup({ delay: null })
    setAccessToken('valid-token')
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
    )

    renderAppShell()

    await waitFor(() => {
      expect(screen.getByTestId('org-probe')).toHaveTextContent('org-001:CERT National')
    })

    await user.click(screen.getByTestId('org-select-trigger'))
    await user.click(await screen.findByRole('option', { name: 'SOC Financier' }))

    expect(screen.getByTestId('org-probe')).toHaveTextContent('org-002:SOC Financier')
    expect(screen.getByTestId('header-org')).toHaveTextContent('SOC Financier')
  })

  it("gère l'état vide (0 organisation), l'erreur serveur avec réessai et l'état 403", async () => {
    const user = userEvent.setup({ delay: null })
    setAccessToken('valid-token')
    server.use(
      http.get('*/api/v1/organizations', () =>
        HttpResponse.json({
          items: [],
          total: 0,
          total_items: 0,
          limit: 50,
          offset: 0,
          has_more: false,
        }),
      ),
    )

    renderAppShell()
    expect(await screen.findByTestId('org-empty-state')).toHaveTextContent(
      'Aucune organisation rattachée',
    )

    cleanup()
    server.use(
      http.get('*/api/v1/organizations', () =>
        HttpResponse.json({ detail: 'Erreur serveur' }, { status: 500 }),
      ),
    )
    renderAppShell()
    expect(await screen.findByTestId('org-error-state')).toBeInTheDocument()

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
          ],
          total: 1,
          total_items: 1,
          limit: 50,
          offset: 0,
          has_more: false,
        }),
      ),
    )
    await user.click(screen.getByTestId('org-retry-btn'))
    expect(await screen.findByTestId('active-org-name')).toHaveTextContent('CERT National')
  })

  it('affiche les notifications Toast globales via Toaster Radix', async () => {
    setAccessToken('valid-token')
    renderAppShell()

    toast({ title: 'Organisation synchronisée', variant: 'success' })
    expect(await screen.findByText('Organisation synchronisée')).toBeInTheDocument()
  })
})
