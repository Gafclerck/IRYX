import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { clearAccessToken, setAccessToken } from '../api/auth-memory'
import { apiClient } from '../api/client'
import {
  ADR0008_POLLING_DEFAULT_INTERVAL_MS,
  ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
  ADR0008_POLLING_MAX_BACKOFF_MS,
  DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  computePollingBackoffMs,
  extractPollingErrorStatus,
  readRetryAfterSeconds,
  resolvePollingIntervalMs,
  usePollingQuery,
} from '../api/polling'
import {
  ReportApiError,
  generateReport,
  getReport,
  getReportTask,
} from '../features/report/services/reportService'
import { server } from './mocks/server'

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

function createTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 0, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

class MockHttpError extends Error {
  readonly status: number
  readonly retryAfterSeconds: number | null

  constructor(message: string, status: number, retryAfterSeconds: number | null = null) {
    super(message)
    this.name = 'MockHttpError'
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

describe('Utilitaires et hook usePollingQuery (ADR-0008 & DP-05)', () => {
  let storageSetItemSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    storageSetItemSpy = vi.spyOn(Storage.prototype, 'setItem')
    clearAccessToken()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    server.resetHandlers()
    clearAccessToken()
  })

  it('parse Retry-After et calcule la cadence ADR-0008 et le recul exponentiel plafonné', () => {
    const validHeaders = new Headers({ 'Retry-After': '3' })
    const zeroHeaders = new Headers({ 'Retry-After': '0' })
    const invalidHeaders = new Headers({ 'Retry-After': 'abc' })
    const response = new Response(null, { status: 202, headers: { 'Retry-After': '5' } })

    expect(readRetryAfterSeconds(validHeaders)).toBe(3)
    expect(readRetryAfterSeconds(response)).toBe(5)
    expect(
      readRetryAfterSeconds({
        retryAfterSeconds: null,
        headers: new Headers({ 'Retry-After': '6' }),
      }),
    ).toBe(6)
    expect(readRetryAfterSeconds(zeroHeaders)).toBeNull()
    expect(readRetryAfterSeconds(invalidHeaders)).toBeNull()
    expect(readRetryAfterSeconds(null)).toBeNull()
    expect(extractPollingErrorStatus({ status: Number.NaN })).toBe(0)
    expect(extractPollingErrorStatus({ status: 403 })).toBe(403)

    expect(resolvePollingIntervalMs(3)).toBe(3000)
    expect(resolvePollingIntervalMs(null)).toBe(ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS * 1000)
    expect(resolvePollingIntervalMs(5, 25)).toBe(25)

    expect(computePollingBackoffMs(1)).toBe(ADR0008_POLLING_DEFAULT_INTERVAL_MS * 2) // 6 000 ms
    expect(computePollingBackoffMs(2)).toBe(ADR0008_POLLING_DEFAULT_INTERVAL_MS * 4) // 12 000 ms
    expect(computePollingBackoffMs(3)).toBe(ADR0008_POLLING_MAX_BACKOFF_MS) // plafonné à 15 000 ms
  })

  it('suit Retry-After: 3 sur HTTP 202 via apiClient et s’arrête à l’état terminal sans écrire dans Storage', async () => {
    setAccessToken('token-polling-valid')
    let callCount = 0
    const receivedAuthHeaders: Array<string | null> = []

    server.use(
      http.get('*/api/v1/cases/:caseId/evidences/:evidenceId/ingestion-status', ({ request }) => {
        callCount += 1
        receivedAuthHeaders.push(request.headers.get('Authorization'))
        if (callCount === 1) {
          return HttpResponse.json(
            {
              evidence_id: 'evi-1',
              status: 'processing',
              progress: 50,
            },
            { status: 202, headers: { 'Retry-After': '3' } },
          )
        }
        return HttpResponse.json(
          {
            evidence_id: 'evi-1',
            status: 'completed',
            progress: 100,
          },
          { status: 200 },
        )
      }),
    )

    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval')
    const queryClient = createTestClient()

    const { result } = renderHook(
      () =>
        usePollingQuery({
          queryKey: ['test-polling', 'http-202'],
          queryFn: async () => {
            const { data, response } = await apiClient.GET(
              '/api/v1/cases/{case_id}/evidences/{evidence_id}/ingestion-status',
              { params: { path: { case_id: 'case-1', evidence_id: 'evi-1' } } },
            )
            return {
              ...(data as { status: string; progress: number }),
              retryAfterSeconds: readRetryAfterSeconds(response),
            }
          },
          isTerminal: (data) => data.status === 'completed',
        }),
      { wrapper: createWrapper(queryClient) },
    )

    await waitFor(() => expect(result.current.data?.status).toBe('processing'))
    expect(result.current.isPollingActive).toBe(true)
    expect(result.current.viewState).toBe('nominal')

    // Vérifie qu'un intervalle à 3 000 ms (Retry-After: 3) a bien été programmé par TanStack Query
    await waitFor(() => {
      const scheduled3s = setIntervalSpy.mock.calls.some((call) => call[1] === 3000)
      expect(scheduled3s).toBe(true)
    })

    await waitFor(() => expect(result.current.data?.status).toBe('completed'), { timeout: 5000 })
    expect(result.current.isPollingActive).toBe(false)
    expect(callCount).toBe(2)
    expect(receivedAuthHeaders).toEqual([
      'Bearer token-polling-valid',
      'Bearer token-polling-valid',
    ])
    expect(storageSetItemSpy).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
  })

  it('interrompt immédiatement la scrutation au démontage du composant', async () => {
    vi.useFakeTimers()
    const queryFn = vi.fn(async (): Promise<{ status: string; retryAfterSeconds: number }> => ({
      status: 'processing',
      retryAfterSeconds: 3,
    }))
    const queryClient = createTestClient()

    const { unmount } = renderHook(
      () =>
        usePollingQuery({
          queryKey: ['test-polling', 'unmount'],
          queryFn,
          isTerminal: (d) => d.status === 'completed',
        }),
      { wrapper: createWrapper(queryClient) },
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(queryFn).toHaveBeenCalledTimes(1)

    unmount()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000)
    })
    expect(queryFn).toHaveBeenCalledTimes(1)
  })

  it('arrête immédiatement la scrutation sur HTTP 401 et HTTP 403 sans basculer en networkCutoff', async () => {
    vi.useFakeTimers()

    for (const statusCode of [401, 403] as const) {
      const queryFn = vi.fn().mockRejectedValue(new MockHttpError(`HTTP ${statusCode}`, statusCode))
      const queryClient = createTestClient()

      const { result, unmount } = renderHook(
        () =>
          usePollingQuery({
            queryKey: ['test-polling', `auth-${statusCode}`],
            queryFn,
          }),
        { wrapper: createWrapper(queryClient) },
      )

      await act(async () => {
        await vi.advanceTimersByTimeAsync(0)
      })

      expect(queryFn).toHaveBeenCalledTimes(1)
      expect(result.current.isNetworkCutoff).toBe(false)
      expect(result.current.consecutiveNetworkErrors).toBe(0)
      expect(result.current.isPollingActive).toBe(false)

      if (statusCode === 401) {
        expect(result.current.isUnauthorized).toBe(true)
        expect(result.current.viewState).toBe('unauthorized')
      } else {
        expect(result.current.isForbidden).toBe(true)
        expect(result.current.viewState).toBe('forbidden')
      }

      await act(async () => {
        await vi.advanceTimersByTimeAsync(20000)
      })
      expect(queryFn).toHaveBeenCalledTimes(1)
      unmount()
    }
  })

  it('applique le recul exponentiel DP-05, bascule en networkCutoff au 3e échec et reprend via retryConnection', async () => {
    vi.useFakeTimers()
    let shouldFail = true
    const queryFn = vi.fn(async (): Promise<{ status: string; retryAfterSeconds: number }> => {
      if (shouldFail) {
        throw new MockHttpError('Panne transport', 0)
      }
      return { status: 'completed', retryAfterSeconds: 3 }
    })

    const queryClient = createTestClient()
    const { result } = renderHook(
      () =>
        usePollingQuery({
          queryKey: ['test-polling', 'dp05'],
          queryFn,
          isTerminal: (d) => d.status === 'completed',
        }),
      { wrapper: createWrapper(queryClient) },
    )

    // 1re tentative -> échec transport #1 -> recul 6 000 ms (polling toujours actif, pas d'état erreur terminal)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(queryFn).toHaveBeenCalledTimes(1)
    expect(result.current.consecutiveNetworkErrors).toBe(1)
    expect(result.current.isNetworkCutoff).toBe(false)
    expect(result.current.isError).toBe(false)
    expect(result.current.isPollingActive).toBe(true)
    expect(result.current.viewState).toBe('loading')

    // Avant 6 000 ms, pas de 2e appel
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5900)
    })
    expect(queryFn).toHaveBeenCalledTimes(1)

    // À 6 000 ms -> 2e tentative -> échec transport #2 -> recul 12 000 ms
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200)
    })
    expect(queryFn).toHaveBeenCalledTimes(2)
    expect(result.current.consecutiveNetworkErrors).toBe(2)
    expect(result.current.isNetworkCutoff).toBe(false)
    expect(result.current.isError).toBe(false)
    expect(result.current.isPollingActive).toBe(true)

    // À +12 000 ms -> 3e tentative -> échec transport #3 -> bascule DP-05 networkCutoff
    await act(async () => {
      await vi.advanceTimersByTimeAsync(12000)
    })
    expect(queryFn).toHaveBeenCalledTimes(DP05_MAX_CONSECUTIVE_NETWORK_ERRORS)
    expect(result.current.consecutiveNetworkErrors).toBe(DP05_MAX_CONSECUTIVE_NETWORK_ERRORS)
    expect(result.current.isNetworkCutoff).toBe(true)
    expect(result.current.viewState).toBe('networkCutoff')
    expect(result.current.isPollingActive).toBe(false)

    // Aucun appel supplémentaire tant que l'opérateur ne relance pas
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000)
    })
    expect(queryFn).toHaveBeenCalledTimes(3)

    // Reprise manuelle via retryConnection()
    shouldFail = false
    await act(async () => {
      result.current.retryConnection()
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(queryFn).toHaveBeenCalledTimes(4)
    expect(result.current.isNetworkCutoff).toBe(false)
    expect(result.current.consecutiveNetworkErrors).toBe(0)
    expect(result.current.viewState).toBe('nominal')
    expect(result.current.data?.status).toBe('completed')
    expect(storageSetItemSpy).not.toHaveBeenCalled()
  })

  it('expose les états chargement, vide, erreur 5xx et nominal sans écrire dans Storage', async () => {
    let resolver: ((val: { readonly items: readonly string[] }) => void) | null = null
    const pendingQueryFn = vi.fn(
      () =>
        new Promise<{ readonly items: readonly string[] }>((resolve) => {
          resolver = resolve
        }),
    )

    const queryClient = createTestClient()
    const { result: loadingHook } = renderHook(
      () =>
        usePollingQuery({
          queryKey: ['test-polling', 'states-loading'],
          queryFn: pendingQueryFn,
          isEmpty: (d) => d.items.length === 0,
          isTerminal: () => true,
        }),
      { wrapper: createWrapper(queryClient) },
    )

    expect(loadingHook.current.viewState).toBe('loading')
    expect(loadingHook.current.isLoading).toBe(true)

    await act(async () => {
      resolver?.({ items: [] })
    })
    await waitFor(() => expect(loadingHook.current.viewState).toBe('empty'))
    expect(loadingHook.current.isEmpty).toBe(true)

    const { result: errorHook } = renderHook(
      () =>
        usePollingQuery({
          queryKey: ['test-polling', 'states-500'],
          queryFn: async () => {
            throw new MockHttpError('Erreur interne', 500)
          },
        }),
      { wrapper: createWrapper(createTestClient()) },
    )

    await waitFor(() => expect(errorHook.current.viewState).toBe('error'))
    expect(errorHook.current.isError).toBe(true)
    expect(errorHook.current.isNetworkCutoff).toBe(false)
    expect(errorHook.current.isPollingActive).toBe(false)

    const { result: nominalHook } = renderHook(
      () =>
        usePollingQuery({
          queryKey: ['test-polling', 'states-nominal'],
          queryFn: async () => ({ items: ['élément-1'] }),
          isEmpty: (d) => d.items.length === 0,
          isTerminal: () => true,
        }),
      { wrapper: createWrapper(createTestClient()) },
    )

    await waitFor(() => expect(nominalHook.current.viewState).toBe('nominal'))
    expect(nominalHook.current.isEmpty).toBe(false)
    expect(nominalHook.current.data?.items).toEqual(['élément-1'])
    expect(storageSetItemSpy).not.toHaveBeenCalled()
  })

  it('route reportService exclusivement via apiClient et authMiddleware sans second client', async () => {
    setAccessToken('jwt-report-memory')
    const getSpy = vi.spyOn(apiClient, 'GET')
    const postSpy = vi.spyOn(apiClient, 'POST')

    const authHeadersSeen: Array<string | null> = []
    server.use(
      http.get('*/api/v1/cases/:caseId/report', ({ request }) => {
        authHeadersSeen.push(request.headers.get('Authorization'))
        return HttpResponse.json(
          { status: 'validated', format: 'markdown', content: '# Rapport' },
          { status: 200, headers: { 'Retry-After': '4' } },
        )
      }),
      http.post('*/api/v1/cases/:caseId/report/generate', ({ request }) => {
        authHeadersSeen.push(request.headers.get('Authorization'))
        return HttpResponse.json(
          {
            task_id: 'task-42',
            status: 'pending',
            progress: 0,
            poll_url: '/api/v1/cases/case-1/tasks/task-42',
          },
          { status: 202, headers: { 'Retry-After': '3' } },
        )
      }),
      http.get('*/api/v1/cases/:caseId/tasks/:taskId', ({ request }) => {
        authHeadersSeen.push(request.headers.get('Authorization'))
        return HttpResponse.json(
          {
            task_id: 'task-42',
            status: 'completed',
            progress: 100,
            poll_url: '/api/v1/cases/case-1/tasks/task-42',
          },
          { status: 200, headers: { 'Retry-After': '3' } },
        )
      }),
    )

    const reportRes = await getReport('case-1')
    const genRes = await generateReport('case-1')
    const taskRes = await getReportTask('case-1', 'task-42')

    expect(reportRes.document?.content).toBe('# Rapport')
    expect(reportRes.retryAfterSeconds).toBe(4)
    expect(genRes.task.task_id).toBe('task-42')
    expect(genRes.retryAfterSeconds).toBe(3)
    expect(taskRes.task.status).toBe('completed')

    expect(getSpy).toHaveBeenCalledTimes(2)
    expect(postSpy).toHaveBeenCalledTimes(1)
    expect(authHeadersSeen).toEqual([
      'Bearer jwt-report-memory',
      'Bearer jwt-report-memory',
      'Bearer jwt-report-memory',
    ])

    // Préservation de Retry-After sur ReportApiError (ex. 503)
    server.use(
      http.get('*/api/v1/cases/:caseId/report', () =>
        HttpResponse.json(
          { detail: 'Service temporairement indisponible' },
          { status: 503, headers: { 'Retry-After': '7' } },
        ),
      ),
    )
    let caughtError: unknown = null
    try {
      await getReport('case-1')
    } catch (err) {
      caughtError = err
    }
    expect(caughtError).toBeInstanceOf(ReportApiError)
    expect((caughtError as ReportApiError).status).toBe(503)
    expect((caughtError as ReportApiError).retryAfterSeconds).toBe(7)
    expect(storageSetItemSpy).not.toHaveBeenCalled()
  })

  it('gère enabled=false, continuePollingOnError (404 Retry-After) et isole les requêtes obsolètes au changement de clé', async () => {
    vi.useFakeTimers()

    // 1. enabled=false : aucune requête initiale ni via retryConnection
    const disabledFn = vi.fn(async () => ({ status: 'ok' }))
    const { result: disabledHook } = renderHook(
      () =>
        usePollingQuery({
          queryKey: ['test-polling', 'disabled'],
          queryFn: disabledFn,
          enabled: false,
        }),
      { wrapper: createWrapper(createTestClient()) },
    )
    await act(async () => {
      disabledHook.current.retryConnection()
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(disabledFn).not.toHaveBeenCalled()
    expect(disabledHook.current.isPollingActive).toBe(false)

    // 2. continuePollingOnError (404 PLAN_NOT_FOUND avec Retry-After: 4)
    let planCall = 0
    const planFn = vi.fn(async (): Promise<{ status: string }> => {
      planCall += 1
      if (planCall === 1) {
        throw new MockHttpError('PLAN_NOT_FOUND', 404, 4)
      }
      return { status: 'ready' }
    })
    const { result: planHook } = renderHook(
      () =>
        usePollingQuery<{ status: string }, MockHttpError>({
          queryKey: ['test-polling', 'plan-404'],
          queryFn: planFn,
          continuePollingOnError: (err) => err.status === 404,
          getRetryAfterSeconds: (_data, err) => err?.retryAfterSeconds,
          isTerminal: (d) => d.status === 'ready',
        }),
      { wrapper: createWrapper(createTestClient()) },
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(planCall).toBe(1)
    expect(planHook.current.viewState).toBe('loading')
    expect(planHook.current.consecutiveNetworkErrors).toBe(0)
    expect(planHook.current.isPollingActive).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000)
      await Promise.resolve()
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(planCall).toBe(2)
    expect(planHook.current.viewState).toBe('nominal')
    expect(planHook.current.isPollingActive).toBe(false)

    // 3. Requête obsolète d'une clé précédente ne pollue pas la nouvelle clé
    let rejectOld: ((err: unknown) => void) | null = null
    const switchFn = vi.fn(({ queryKey }: { readonly queryKey: readonly unknown[] }) => {
      if (queryKey[1] === 'case-old') {
        return new Promise<{ status: string }>((_resolve, reject) => {
          rejectOld = reject
        })
      }
      return Promise.resolve({ status: 'completed' })
    })

    const switchClient = createTestClient()
    const { result: switchHook, rerender } = renderHook(
      ({ caseId }: { readonly caseId: string }) =>
        usePollingQuery({
          queryKey: ['test-polling', caseId],
          queryFn: switchFn,
          isTerminal: (d) => d.status === 'completed',
        }),
      { initialProps: { caseId: 'case-old' }, wrapper: createWrapper(switchClient) },
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    rerender({ caseId: 'case-new' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
      rejectOld?.(new MockHttpError('Panne tardive', 0))
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(switchHook.current.consecutiveNetworkErrors).toBe(0)
    expect(switchHook.current.isNetworkCutoff).toBe(false)
    expect(switchHook.current.viewState).toBe('nominal')
  })
})
