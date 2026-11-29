import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { clearAccessToken, setAccessToken } from '../api/auth-memory'
import { ReportPage } from '../pages/ReportPage'
import { MOCK_REPORT_CONTENT, MOCK_REPORT_SHA256_MD, resetMockReport } from './mocks/handlers'
import { server } from './mocks/server'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

function readBlobAsText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

function readBlobAsBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

function renderReportPage(caseId = 'case-001') {
  return render(
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter initialEntries={[`/cases/${caseId}/report`]}>
        <Routes>
          <Route path="/cases/:caseId/report" element={<ReportPage pollIntervalMs={10} />} />
          <Route path="/cases" element={<div>Liste des dossiers</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Story F5.2 / 14.3 - Téléchargement du rapport scellé et en-tête X-Report-SHA256', () => {
  let originalFetch: typeof globalThis.fetch
  let simulation: string | null
  let createdBlobs: Blob[]
  let createdObjectUrls: string[]
  let clickedLinks: { readonly href: string; readonly download: string }[]
  let createObjectUrl: ReturnType<typeof vi.fn>
  let revokeObjectUrl: ReturnType<typeof vi.fn>
  let downloadCalls: string[]
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    user = userEvent.setup({ delay: null })
    setAccessToken('mock-valid-token')
    resetMockReport()
    simulation = null
    createdBlobs = []
    createdObjectUrls = []
    clickedLinks = []
    downloadCalls = []

    originalFetch = globalThis.fetch
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const captured = input instanceof Request ? input.clone() : new Request(input, init)
      const url = new URL(captured.url)

      if (url.pathname.includes('/download')) {
        downloadCalls.push(url.pathname)
      }
      if (url.pathname.includes('/reports') && simulation) {
        const headers = new Headers(captured.headers)
        headers.set('X-Simulation-Report', simulation)
        return originalFetch(new Request(captured, { headers }))
      }
      return originalFetch(input, init)
    }) as typeof fetch

    createObjectUrl = vi.fn((blob: Blob) => {
      createdBlobs.push(blob)
      const url = `blob:rapport-test/${createdBlobs.length}`
      createdObjectUrls.push(url)
      return url
    })
    revokeObjectUrl = vi.fn((url: string) => {
      expect(createdObjectUrls).toContain(url)
    })
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrl,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectUrl,
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clickedLinks.push({ href: this.href, download: this.download })
    })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
    server.resetHandlers()
    resetMockReport()
    clearAccessToken()
  })

  it('télécharge via GET .../reports/{id}/download, vérifie X-Report-SHA256 et sert les octets exacts sans stockage', async () => {
    const storageSetItem = vi.spyOn(Storage.prototype, 'setItem')
    renderReportPage()

    await screen.findByTestId('report-preview')
    const button = screen.getByTestId('report-download-button')
    expect(button).toBeEnabled()

    await user.click(button)

    await waitFor(() => expect(clickedLinks).toHaveLength(1))
    expect(downloadCalls).toContain('/api/v1/cases/case-001/reports/case-001-rep-002/download')
    expect(clickedLinks[0]!.download).toBe('rapport-case-001-v2.md')
    expect(revokeObjectUrl).toHaveBeenCalledWith(createdObjectUrls[0])

    const verifiedBanner = await screen.findByTestId('report-verified-header-sha256')
    expect(verifiedBanner).toHaveTextContent('En-tête X-Report-SHA256 vérifié')
    expect(verifiedBanner).toHaveTextContent(MOCK_REPORT_SHA256_MD)

    const downloadedBlob = createdBlobs[0]!
    expect(await readBlobAsText(downloadedBlob)).toBe(MOCK_REPORT_CONTENT)
    const receivedBytes = new TextEncoder().encode(MOCK_REPORT_CONTENT)
    const downloadedBytes = await readBlobAsBytes(downloadedBlob)
    expect(Array.from(downloadedBytes)).toEqual(Array.from(receivedBytes))
    expect(storageSetItem).not.toHaveBeenCalled()
  })

  it('filtre par format JSON et télécharge la version JSON avec extension .json', async () => {
    renderReportPage()

    await screen.findByTestId('report-preview')
    await user.click(screen.getByTestId('report-filter-json'))

    await waitFor(() => expect(screen.getByTestId('report-format')).toHaveTextContent('json'))
    await user.click(screen.getByTestId('report-download-button'))

    await waitFor(() => expect(clickedLinks).toHaveLength(1))
    expect(clickedLinks[0]!.download).toBe('rapport-case-001-v1.json')
    expect(createdBlobs[0]!.type).toContain('application/json')
  })

  it('affiche l’empreinte SHA-256 tronquée et copiable intégralement', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    renderReportPage()
    await screen.findByTestId('report-preview')

    const value = screen.getByTestId('report-fingerprint-value')
    expect(value).toHaveTextContent(
      `${MOCK_REPORT_SHA256_MD.slice(0, 8)}...${MOCK_REPORT_SHA256_MD.slice(-8)}`,
    )
    expect(screen.getByTestId('report-fingerprint-copy')).toBeEnabled()

    await user.click(screen.getByTestId('report-fingerprint-copy'))
    expect(writeText).toHaveBeenCalledWith(MOCK_REPORT_SHA256_MD)
    expect(await screen.findByTestId('report-fingerprint-copy')).toHaveTextContent('Copié !')
  })

  it('signale un échec de téléchargement et permet de réessayer', async () => {
    renderReportPage()
    await screen.findByTestId('report-preview')

    simulation = 'download-error'
    await user.click(screen.getByTestId('report-download-button'))

    const error = await screen.findByTestId('report-download-error')
    expect(within(error).getByTestId('report-download-error-message')).toHaveTextContent(
      'Échec du téléchargement du rapport scellé.',
    )

    simulation = null
    await user.click(within(error).getByTestId('report-download-retry'))
    await waitFor(() => expect(clickedLinks).toHaveLength(1))
    expect(screen.queryByTestId('report-download-error')).not.toBeInTheDocument()
  })

  it('cache le panneau de téléchargement en cas d’accès refusé (403)', async () => {
    simulation = 'forbidden'
    renderReportPage()

    expect(await screen.findByTestId('report-forbidden-state')).toBeInTheDocument()
    expect(screen.queryByTestId('report-download-panel')).not.toBeInTheDocument()
  })
})
