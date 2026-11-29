import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { RegisterPage } from '../pages/RegisterPage'
import { clearAccessToken, getAccessToken, getSessionUser } from '../api/auth-memory'
import { apiClient, enableSilentRefresh, resetAuthSession, setAccessToken } from '../api'

function renderRegisterPage(initialRoute = '/register') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<div data-testid="login-page">Connexion</div>} />
        <Route path="/cases" element={<div data-testid="cases-page">Enquêtes</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Écran /register et Création de compte (analyste seul ou organisation)', () => {
  beforeEach(() => {
    resetAuthSession()
    clearAccessToken()
    vi.restoreAllMocks()
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  it('affiche le formulaire avec champ organisation optionnel et focus sur Nom complet', () => {
    renderRegisterPage()

    expect(screen.getByRole('heading', { name: 'Créer un compte' })).toBeInTheDocument()
    const nameInput = screen.getByLabelText('Nom complet')
    expect(nameInput).toHaveFocus()
    expect(screen.getByLabelText(/Nom de l'organisation/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Créer mon compte' })).toBeEnabled()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/login')
  })

  it('bloque un mot de passe faible ou une confirmation discordante côté Zod', async () => {
    const user = userEvent.setup()
    renderRegisterPage()

    await user.type(screen.getByLabelText('Nom complet'), 'Amina Diallo')
    await user.type(screen.getByLabelText('Adresse électronique'), 'amina@iryx.local')
    await user.type(screen.getByLabelText('Mot de passe'), 'faible')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'autre')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))

    expect(
      await screen.findByText('Le mot de passe doit contenir au moins 12 caractères.'),
    ).toBeInTheDocument()
    expect(await screen.findByText('Les mots de passe ne correspondent pas.')).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
  })

  it('permet à un analyste seul de créer son compte sans organisation_name et devient admin', async () => {
    const user = userEvent.setup()
    const localStorageSpy = vi.spyOn(window.localStorage, 'setItem')
    const sessionStorageSpy = vi.spyOn(window.sessionStorage, 'setItem')

    renderRegisterPage()

    await user.type(screen.getByLabelText('Nom complet'), 'Amina Diallo')
    await user.type(screen.getByLabelText('Adresse électronique'), 'solo@iryx.local')
    await user.type(screen.getByLabelText('Mot de passe'), 'StrongPassword123!')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))

    await waitFor(() => {
      expect(screen.getByTestId('cases-page')).toBeInTheDocument()
    })

    expect(getAccessToken()).toBe('mock-registered-access-token-bearer-15min')
    expect(getSessionUser()).toEqual({
      userName: 'Amina Diallo',
      organizationName: 'Espace personnel — Amina Diallo',
      role: 'admin',
    })

    const appLocalStorageCalls = localStorageSpy.mock.calls.filter(
      ([key]) => key !== '__msw-cookie-store__',
    )
    expect(appLocalStorageCalls).toHaveLength(0)
    expect(sessionStorageSpy).not.toHaveBeenCalled()
  })

  it('permet de créer un compte avec un nom d’organisation explicite', async () => {
    const user = userEvent.setup()
    renderRegisterPage()

    await user.type(screen.getByLabelText('Nom complet'), 'Koffi Mensah')
    await user.type(screen.getByLabelText('Adresse électronique'), 'koffi@cert.org')
    await user.type(screen.getByLabelText(/Nom de l'organisation/i), 'CERT Afrique')
    await user.type(screen.getByLabelText('Mot de passe'), 'StrongPassword123!')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))

    await waitFor(() => {
      expect(screen.getByTestId('cases-page')).toBeInTheDocument()
    })

    expect(getSessionUser()).toEqual({
      userName: 'Koffi Mensah',
      organizationName: 'CERT Afrique',
      role: 'admin',
    })
  })

  it('affiche le message exact de l’enveloppe FastAPI { error: { code, message } } sur HTTP 409', async () => {
    const user = userEvent.setup()
    renderRegisterPage()

    await user.type(screen.getByLabelText('Nom complet'), 'Déjà Inscrit')
    await user.type(screen.getByLabelText('Adresse électronique'), 'existant@iryx.local')
    await user.type(screen.getByLabelText('Mot de passe'), 'StrongPassword123!')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(
      screen.getByText('Un utilisateur avec cette adresse email existe déjà.'),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
  })

  it('rejoue correctement une mutation POST après 401 + silent refresh sans perdre le corps JSON', async () => {
    enableSilentRefresh()
    setAccessToken('mock-expired-token')

    let receivedBody: unknown = null
    server.use(
      http.post('*/api/v1/organizations/:orgId/cases', async ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth?.includes('expired')) {
          return HttpResponse.json(
            { error: { code: 'INVALID_TOKEN', message: 'Expiré' } },
            { status: 401 },
          )
        }
        receivedBody = await request.json()
        return HttpResponse.json(
          {
            id: 'case-replayed',
            organization_id: 'org-001',
            title: 'Dossier rejoué',
            description: 'Corps préservé',
            status: 'open',
            created_by: 'user-001',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { status: 201 },
        )
      }),
    )

    const { data, response } = await apiClient.POST('/api/v1/organizations/{org_id}/cases', {
      params: { path: { org_id: 'org-001' } },
      body: { title: 'Dossier rejoué', description: 'Corps préservé' },
    })

    expect(response.status).toBe(201)
    expect(data?.id).toBe('case-replayed')
    expect(receivedBody).toEqual({ title: 'Dossier rejoué', description: 'Corps préservé' })
  })
})
