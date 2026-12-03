import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setAccessToken, setSessionUser } from '../api/auth-memory'
import { ResultsPage } from '../pages/ResultsPage'
import { server } from './mocks/server'
import { createDeferred, createTestQueryClient, onMswRequest, setupUser } from './utils/test-utils'

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="current-path">{location.pathname}</div>
}

function renderResultsPage(caseId = 'case-001') {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[`/cases/${caseId}/results`]}>
        <LocationProbe />
        <Routes>
          <Route path="/cases/:caseId/results" element={<ResultsPage />} />
          <Route path="/cases" element={<div>Liste des dossiers</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Story F4.7 - Panneau latéral d’inspection de la source', () => {
  let detailRequests: URL[]
  let downloadRequests: { url: URL; auth: string | null }[]
  let clipboardWriteText: ReturnType<typeof vi.fn>
  let originalClipboard: PropertyDescriptor | undefined
  let storageSetItem: ReturnType<typeof vi.spyOn>
  let user: ReturnType<typeof setupUser>

  beforeEach(() => {
    user = setupUser()
    setAccessToken('mock-valid-token')
    setSessionUser({ userName: 'Analyste Forensique', role: 'analyst' })

    detailRequests = []
    downloadRequests = []
    onMswRequest((captured) => {
      const url = new URL(captured.url)
      if (/\/observations\/[^/]+$/.test(url.pathname)) {
        if (url.searchParams.get('download') === 'full') {
          downloadRequests.push({
            url,
            auth: captured.headers.get('Authorization'),
          })
        } else {
          detailRequests.push(url)
        }
      }
    })

    originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
    clipboardWriteText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: clipboardWriteText },
      configurable: true,
      writable: true,
    })
    storageSetItem = vi.spyOn(Storage.prototype, 'setItem')
  })

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard)
    } else {
      Reflect.deleteProperty(navigator, 'clipboard')
    }
  })

  async function openFirstSource() {
    renderResultsPage()
    expect(await screen.findByTestId('timeline-list')).toBeInTheDocument()
    const origin = screen.getAllByTestId('timeline-source-chip')[0] as HTMLButtonElement
    await user.click(origin)
    return origin
  }

  it('ouvre le tiroir depuis la source sans quitter la chronologie et restaure le focus', async () => {
    const origin = await openFirstSource()

    const drawer = await screen.findByTestId('source-detail-drawer')
    expect(drawer).toBeInTheDocument()
    expect(screen.getByTestId('current-path')).toHaveTextContent('/cases/case-001/results')
    expect(screen.getByTestId('timeline-list')).toBeInTheDocument()
    expect(screen.getByTestId('source-drawer-close')).toHaveFocus()

    expect(within(drawer).getByTestId('source-file-name')).toHaveTextContent('Security.evtx')
    expect(within(drawer).getByTestId('source-event-identifier')).toHaveTextContent('evt-001')
    expect(within(drawer).getByTestId('source-line')).toHaveTextContent('1')
    expect(within(drawer).getByTestId('source-raw-excerpt')).toHaveClass('font-mono')
    expect(within(drawer).getByTestId('source-confidentiality-note')).toHaveTextContent(
      'Original conservé en local. Aucun contenu original transmis.',
    )
    expect(within(drawer).getByTestId('source-proof-fingerprint')).toHaveTextContent(/…$/)
    expect(storageSetItem).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)

    await user.click(within(drawer).getByTestId('source-copy-proof'))
    await waitFor(() => expect(clipboardWriteText).toHaveBeenCalledTimes(1))
    expect(clipboardWriteText).toHaveBeenCalledWith('01'.repeat(32))

    await user.click(within(drawer).getByTestId('source-drawer-close'))
    await waitFor(() =>
      expect(screen.queryByTestId('source-detail-drawer')).not.toBeInTheDocument(),
    )
    expect(origin).toHaveFocus()
    expect(detailRequests).toHaveLength(1)
  })

  it('ouvre aussi le tiroir depuis la ligne d’événement et ferme avec Échap', async () => {
    renderResultsPage()
    expect(await screen.findByTestId('timeline-list')).toBeInTheDocument()
    const origin = screen.getAllByTestId('timeline-event-open')[0] as HTMLButtonElement

    await user.click(origin)
    expect(await screen.findByTestId('source-detail-drawer')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(screen.queryByTestId('source-detail-drawer')).not.toBeInTheDocument(),
    )
    expect(origin).toHaveFocus()
  })

  it('affiche immédiatement un squelette pendant le chargement du détail', async () => {
    const pendingObs = createDeferred<void>()
    server.use(
      http.get('*/api/v1/cases/:caseId/observations/:observationId', async ({ params }) => {
        await pendingObs.promise
        return HttpResponse.json({
          id: String(params.observationId),
          case_id: String(params.caseId),
          source_id: 'evi-001',
          tool_name: 'Analyseur EVTX',
          tool_execution_id: 'exec-evi-001',
          normalized_content: {
            file_name: 'Security.evtx',
            event_id: 'evt-001',
            line: 1,
            status: 'available',
            sha256: '01'.repeat(32),
            raw_text: '2026-11-20T09:00:00.000Z Analyseur EVTX [Security.evtx:1] fait technique 1',
          },
          timestamp_utc: '2026-11-20T09:00:00.000Z',
          source_location: 'Security.evtx:1',
          created_at: '2026-11-20T09:00:00.000Z',
        })
      }),
    )

    await openFirstSource()

    expect(await screen.findByTestId('source-drawer-loading')).toBeInTheDocument()
    expect(screen.queryByTestId('source-raw-excerpt')).not.toBeInTheDocument()
    pendingObs.resolve()
    expect(await screen.findByTestId('source-raw-excerpt')).toBeInTheDocument()
  })

  it('affiche le message dédié quand aucun texte complémentaire existe', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/observations/:observationId', ({ params }) =>
        HttpResponse.json({
          id: String(params.observationId),
          case_id: String(params.caseId),
          source_id: 'evi-001',
          tool_name: 'Analyseur EVTX',
          tool_execution_id: 'exec-evi-001',
          normalized_content: {
            file_name: 'Security.evtx',
            event_id: 'evt-001',
            line: 1,
            status: 'available',
            sha256: '01'.repeat(32),
            raw_text: '',
          },
          timestamp_utc: '2026-11-20T09:00:00.000Z',
          source_location: 'Security.evtx:1',
          created_at: '2026-11-20T09:00:00.000Z',
        }),
      ),
    )

    await openFirstSource()

    expect(await screen.findByTestId('source-empty-message')).toHaveTextContent(
      'Aucun détail textuel supplémentaire pour cette observation',
    )
  })

  it('affiche une erreur avec motif technique et permet de réessayer', async () => {
    let shouldFail = true
    server.use(
      http.get('*/api/v1/cases/:caseId/observations/:observationId', ({ params }) => {
        if (shouldFail) {
          return HttpResponse.json(
            { detail: 'Erreur interne lors de la récupération de l’observation.' },
            { status: 500 },
          )
        }
        return HttpResponse.json({
          id: String(params.observationId),
          case_id: String(params.caseId),
          source_id: 'evi-001',
          tool_name: 'Analyseur EVTX',
          tool_execution_id: 'exec-evi-001',
          normalized_content: {
            file_name: 'Security.evtx',
            event_id: 'evt-001',
            line: 1,
            status: 'available',
            sha256: '01'.repeat(32),
            raw_text: 'extrait rétabli',
          },
          timestamp_utc: '2026-11-20T09:00:00.000Z',
          source_location: 'Security.evtx:1',
          created_at: '2026-11-20T09:00:00.000Z',
        })
      }),
    )

    await openFirstSource()

    const errorBlock = await screen.findByTestId('source-drawer-error')
    expect(errorBlock).toHaveTextContent('Données de source indisponibles')
    expect(within(errorBlock).getByTestId('source-error-reason')).toHaveTextContent(
      'Erreur interne lors de la récupération de l’observation.',
    )

    shouldFail = false
    await user.click(within(errorBlock).getByTestId('source-drawer-retry'))
    expect(await screen.findByTestId('source-raw-excerpt')).toBeInTheDocument()
    expect(detailRequests).toHaveLength(2)
  })

  it('affiche une interdiction de consultation sur 403 sans exposer l’extrait', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/observations/:observationId', () =>
        HttpResponse.json(
          { detail: "Vous n'avez pas accès à cette observation." },
          { status: 403 },
        ),
      ),
    )

    await openFirstSource()

    const forbidden = await screen.findByTestId('source-drawer-forbidden')
    expect(forbidden).toHaveTextContent('Consultation de la source interdite.')
    expect(screen.queryByTestId('source-raw-excerpt')).not.toBeInTheDocument()
  })

  it('affiche un message neutre sur 404', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/observations/:observationId', () =>
        HttpResponse.json(
          { detail: 'Observation introuvable pour ce dossier.' },
          { status: 404 },
        ),
      ),
    )

    await openFirstSource()

    expect(await screen.findByTestId('source-drawer-not-found')).toHaveTextContent(
      'Source introuvable.',
    )
  })

  it('signale un statut inconnu et désactive les actions dépendantes', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/observations/:observationId', ({ params }) =>
        HttpResponse.json({
          id: String(params.observationId),
          case_id: String(params.caseId),
          source_id: 'evi-001',
          tool_name: 'Analyseur EVTX',
          tool_execution_id: 'exec-evi-001',
          normalized_content: {
            file_name: 'Security.evtx',
            event_id: 'evt-001',
            line: 1,
            status: 'etat_non_reconnu',
            sha256: '01'.repeat(32),
            raw_text: Array.from({ length: 501 }, (_, index) => `ligne ${index + 1}`).join('\n'),
          },
          timestamp_utc: '2026-11-20T09:00:00.000Z',
          source_location: 'Security.evtx:1',
          created_at: '2026-11-20T09:00:00.000Z',
        }),
      ),
    )

    await openFirstSource()

    expect(await screen.findByTestId('source-unknown-status')).toHaveTextContent(
      'État inconnu (etat_non_reconnu)',
    )
    expect(screen.getByTestId('source-copy-excerpt')).toBeDisabled()
    expect(screen.getByTestId('source-copy-proof')).toBeDisabled()
    expect(screen.getByTestId('source-download-full')).toBeDisabled()
  })

  it('tronque à 500 lignes avec bannière et téléchargement authentifié sans précharger le contenu intégral', async () => {
    server.use(
      http.get('*/api/v1/cases/:caseId/observations/:observationId', ({ params, request }) => {
        if (new URL(request.url).searchParams.get('download') === 'full') {
          return new HttpResponse('ligne-1\nligne-2\n', {
            status: 200,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        }
        return HttpResponse.json({
          id: String(params.observationId),
          case_id: String(params.caseId),
          source_id: 'evi-001',
          tool_name: 'Analyseur EVTX',
          tool_execution_id: 'exec-evi-001',
          normalized_content: {
            file_name: 'Security.evtx',
            event_id: 'evt-001',
            line: 1,
            status: 'available',
            sha256: '01'.repeat(32),
            raw_text: Array.from({ length: 501 }, (_, index) => `ligne ${index + 1}`).join('\n'),
          },
          timestamp_utc: '2026-11-20T09:00:00.000Z',
          source_location: 'Security.evtx:1',
          created_at: '2026-11-20T09:00:00.000Z',
        })
      }),
    )

    await openFirstSource()

    const banner = await screen.findByTestId('source-truncation-banner')
    expect(within(banner).getByTestId('source-truncation-message')).toHaveTextContent(
      'Extrait tronqué à 500 lignes / 64 Ko',
    )
    const download = within(banner).getByTestId('source-download-full')
    expect(download).toHaveTextContent("Télécharger l'extrait complet")
    expect(download.tagName).toBe('BUTTON')

    const preview = screen.getByTestId('source-raw-excerpt')
    expect(preview.textContent?.split('\n')).toHaveLength(500)
    expect(preview).not.toHaveTextContent('ligne 501')

    // L'affichage ne charge jamais le contenu intégral : seul le clic authentifié le demandera.
    expect(detailRequests).toHaveLength(1)
    expect(detailRequests[0]?.searchParams.get('download')).toBeNull()
    expect(downloadRequests).toHaveLength(0)

    const createObjectUrlSpy = vi.fn(() => 'blob:mock-source')
    const revokeObjectUrlSpy = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectUrlSpy,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectUrlSpy,
    })
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)

    await user.click(download)

    await waitFor(() => {
      expect(downloadRequests).toHaveLength(1)
    })
    expect(downloadRequests[0]?.url.pathname).toMatch(/\/observations\/case-001-obs-001$/)
    expect(downloadRequests[0]?.url.searchParams.get('download')).toBe('full')
    expect(downloadRequests[0]?.auth).toBe('Bearer mock-valid-token')
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1)
    expect(anchorClickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-source')
  })

  it('ne journalise aucun contenu d’extrait forensique', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await openFirstSource()
    expect(await screen.findByTestId('source-raw-excerpt')).toBeInTheDocument()

    const logged = [...logSpy.mock.calls, ...errorSpy.mock.calls]
      .map((call) => call.map(String).join(' '))
      .join('\n')
    expect(logged).not.toContain('fait technique')
    expect(logged).not.toContain('Security.evtx')
  })
}, 15000)
