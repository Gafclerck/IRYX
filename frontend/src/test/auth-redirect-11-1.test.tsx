import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { RootRedirect } from '../features/auth/components/RootRedirect'
import { LoginPage } from '../pages/LoginPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { clearAccessToken, setAccessToken } from '../api/auth-memory'
import { resetAuthSession, setAttemptedInitialRefresh } from '../api/auth-session'

describe('Story 11.1 : Refonte /login, redirection racine / et page 404 V1', () => {
  beforeEach(() => {
    resetAuthSession()
    clearAccessToken()
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  afterEach(() => {
    cleanup()
    resetAuthSession()
    clearAccessToken()
  })

  it('redirige immédiatement / vers /cases lorsqu’un jeton est déjà actif en mémoire', () => {
    setAccessToken('active-session-token')

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/cases" element={<div data-testid="cases-dest">Enquêtes</div>} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByTestId('cases-dest')).toBeInTheDocument()
  })

  it('tente DP-06 sur / puis oriente vers /cases si le renouvellement silencieux réussit', async () => {
    server.use(
      http.post('*/api/v1/auth/refresh', () =>
        HttpResponse.json({
          access_token: 'refreshed-token',
          token_type: 'bearer',
          expires_in: 900,
        }),
      ),
    )

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/cases" element={<div data-testid="cases-dest">Enquêtes</div>} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('cases-dest')).toBeInTheDocument()
    })
  })

  it('redirige / vers /login si la session est expirée ou absente', async () => {
    setAttemptedInitialRefresh(true)

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/cases" element={<div data-testid="cases-dest">Enquêtes</div>} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('login-card')).toBeInTheDocument()
    })
    expect(screen.getByTestId('login-logo')).toBeInTheDocument()
  })

  it('rend NotFoundPage avec les tokens V1 et un lien vers /', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    )

    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /retour à l'accueil/i })).toHaveAttribute('href', '/')
  })
})
