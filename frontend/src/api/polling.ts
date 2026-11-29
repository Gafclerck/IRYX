import { useCallback, useEffect, useRef, useState } from 'react'
import {
  useQuery,
  type QueryFunctionContext,
  type QueryKey,
  type UseQueryResult,
} from '@tanstack/react-query'

/**
 * Constantes de scrutation REST ADR-0008 (Option A) et DP-05.
 * Le seuil de coupure réseau prolongée reste « à décider » (docs/frontend/15-decisions-ouvertes.md) ;
 * la valeur technique par défaut (3 échecs transport consécutifs) protège l'infrastructure.
 */
export const ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS = 3
export const ADR0008_POLLING_DEFAULT_INTERVAL_MS = 3000
export const ADR0008_POLLING_MAX_BACKOFF_MS = 15000
export const DP05_MAX_CONSECUTIVE_NETWORK_ERRORS = 3

export type PollingViewState =
  'loading' | 'empty' | 'error' | 'unauthorized' | 'forbidden' | 'networkCutoff' | 'nominal'

type RetryAfterSource =
  | Response
  | Headers
  | { readonly headers?: Headers }
  | { readonly retryAfterSeconds?: number | null }
  | number
  | null
  | undefined

/**
 * Extrait un délai en secondes strictement positif depuis un en-tête `Retry-After`
 * (ou une réponse / un objet porteur de `retryAfterSeconds`) selon ADR-0008.
 * Ignore les valeurs nulles, <= 0 ou non entières.
 */
export function readRetryAfterSeconds(source: RetryAfterSource): number | null {
  if (source === null || source === undefined) return null

  if (typeof source === 'number') {
    return Number.isFinite(source) && source > 0 ? Math.floor(source) : null
  }

  if (typeof source === 'object' && 'retryAfterSeconds' in source) {
    const val = source.retryAfterSeconds
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      return Math.floor(val)
    }
  }

  const headers: Headers | undefined =
    source instanceof Headers
      ? source
      : 'headers' in source && source.headers
        ? source.headers
        : undefined

  const raw = headers?.get('Retry-After')?.trim()
  if (!raw || !/^\d+$/.test(raw)) return null

  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

/**
 * Calcule l'intervalle de scrutation en millisecondes selon `Retry-After` (défaut 3 s).
 */
export function resolvePollingIntervalMs(
  retryAfterSeconds?: number | null,
  overrideIntervalMs?: number,
): number {
  if (
    overrideIntervalMs !== undefined &&
    Number.isFinite(overrideIntervalMs) &&
    overrideIntervalMs >= 0
  ) {
    return overrideIntervalMs
  }
  const seconds =
    retryAfterSeconds && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
      ? retryAfterSeconds
      : ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS
  return seconds * 1000
}

/**
 * Calcule le recul exponentiel plafonné (ADR-0008) en cas d'erreur de transport HTTP.
 */
export function computePollingBackoffMs(
  consecutiveNetworkErrors: number,
  overrideIntervalMs?: number,
): number {
  if (
    overrideIntervalMs !== undefined &&
    Number.isFinite(overrideIntervalMs) &&
    overrideIntervalMs >= 0
  ) {
    return overrideIntervalMs
  }
  const step = Math.max(1, consecutiveNetworkErrors)
  return Math.min(
    ADR0008_POLLING_DEFAULT_INTERVAL_MS * Math.pow(2, step),
    ADR0008_POLLING_MAX_BACKOFF_MS,
  )
}

/**
 * Extrait un code HTTP numérique fini depuis une erreur applicative ; retourne `0` pour une erreur transport.
 */
export function extractPollingErrorStatus(error: unknown): number {
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number' &&
    Number.isFinite((error as { status: number }).status)
  ) {
    return (error as { status: number }).status
  }
  return 0
}

/** Indique si le code HTTP impose l'arrêt immédiat de la scrutation (401 ou 403). */
export function isAuthStoppingStatus(status: number): boolean {
  return status === 401 || status === 403
}

/** Indique si une erreur relève d'une panne de transport (code 0). */
export function isNetworkTransportError(error: unknown): boolean {
  return extractPollingErrorStatus(error) === 0
}

function serializeKeyValue(value: unknown, seen = new WeakSet<object>()): string {
  if (value === null || typeof value !== 'object') {
    return typeof value === 'string' ? JSON.stringify(value) : String(value)
  }
  if (seen.has(value)) return '"[Circular]"'
  seen.add(value)
  if (Array.isArray(value)) {
    return `[${value.map((item) => serializeKeyValue(item, seen)).join(',')}]`
  }
  const entries = Object.keys(value as Record<string, unknown>)
    .sort()
    .map(
      (key) =>
        `${JSON.stringify(key)}:${serializeKeyValue((value as Record<string, unknown>)[key], seen)}`,
    )
  return `{${entries.join(',')}}`
}

function readDefaultRetryAfter<TData, TError>(
  data: TData | undefined,
  error: TError | null,
): number | null {
  const fromError = readRetryAfterSeconds(error as RetryAfterSource)
  if (fromError !== null) return fromError
  return readRetryAfterSeconds(data as RetryAfterSource)
}

export interface UsePollingQueryOptions<TData, TError = Error> {
  readonly queryKey: QueryKey
  readonly queryFn: (context: QueryFunctionContext) => Promise<TData>
  readonly enabled?: boolean
  readonly isTerminal?: (data: TData) => boolean
  readonly isEmpty?: (data: TData) => boolean
  readonly getRetryAfterSeconds?: (
    data: TData | undefined,
    error: TError | null,
  ) => number | null | undefined
  readonly continuePollingOnError?: (error: TError) => boolean
  readonly isTransportError?: (error: unknown) => boolean
  readonly maxConsecutiveNetworkErrors?: number
  /** Réservé aux tests automatisés : surcharge l'intervalle sans altérer la logique ADR-0008. */
  readonly pollIntervalMs?: number
  readonly staleTime?: number
  readonly gcTime?: number
}

export interface UsePollingQueryResult<TData, TError = Error> {
  readonly data: TData | undefined
  readonly error: TError | null
  readonly viewState: PollingViewState
  readonly isLoading: boolean
  readonly isFetching: boolean
  readonly isEmpty: boolean
  readonly isError: boolean
  readonly isUnauthorized: boolean
  readonly isForbidden: boolean
  readonly isNetworkCutoff: boolean
  readonly isPollingActive: boolean
  readonly consecutiveNetworkErrors: number
  readonly refetch: UseQueryResult<TData, TError>['refetch']
  readonly retryConnection: () => void
}

/**
 * Helper TanStack Query de scrutation REST conforme à ADR-0008 et DP-05 (Story 10.4).
 *
 * - Cadence pilotée par `Retry-After` (3 s par défaut).
 * - Arrêt immédiat sur état terminal, réponse 401/403, erreur serveur non transitoire ou démontage.
 * - Recul exponentiel plafonné à 15 s sur erreurs réseau, bascule `networkCutoff` après
 *   `DP05_MAX_CONSECUTIVE_NETWORK_ERRORS` échecs consécutifs et reprise via `retryConnection`.
 * - Aucun stockage persistant (`localStorage` / `sessionStorage`).
 */
export function usePollingQuery<TData, TError = Error>({
  queryKey,
  queryFn,
  enabled = true,
  isTerminal,
  isEmpty,
  getRetryAfterSeconds,
  continuePollingOnError,
  isTransportError = isNetworkTransportError,
  maxConsecutiveNetworkErrors = DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  pollIntervalMs,
  staleTime = 0,
  gcTime,
}: UsePollingQueryOptions<TData, TError>): UsePollingQueryResult<TData, TError> {
  const [isNetworkCutoff, setIsNetworkCutoff] = useState(false)
  const [consecutiveNetworkErrors, setConsecutiveNetworkErrors] = useState(0)

  const mountedRef = useRef(true)
  const consecutiveRef = useRef(0)
  const cutoffRef = useRef(false)
  const generationRef = useRef(0)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const serializedKey = serializeKeyValue(queryKey)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    generationRef.current += 1
    consecutiveRef.current = 0
    cutoffRef.current = false
    setConsecutiveNetworkErrors(0)
    setIsNetworkCutoff(false)
  }, [serializedKey, enabled])

  const wrappedQueryFn = useCallback(
    async (context: QueryFunctionContext): Promise<TData> => {
      const requestGeneration = generationRef.current
      const isStaleGeneration = () =>
        !mountedRef.current || requestGeneration !== generationRef.current

      try {
        const result = await queryFn(context)
        if (!isStaleGeneration()) {
          consecutiveRef.current = 0
          cutoffRef.current = false
          setConsecutiveNetworkErrors((prev) => (prev === 0 ? prev : 0))
          setIsNetworkCutoff((prev) => (prev ? false : prev))
        }
        return result
      } catch (err) {
        if (isStaleGeneration()) {
          throw err
        }
        const typedError = err as TError
        const status = extractPollingErrorStatus(err)

        if (isAuthStoppingStatus(status) || continuePollingOnError?.(typedError)) {
          consecutiveRef.current = 0
          cutoffRef.current = false
          setConsecutiveNetworkErrors((prev) => (prev === 0 ? prev : 0))
          setIsNetworkCutoff((prev) => (prev ? false : prev))
          throw err
        }

        if (isTransportError(err)) {
          const nextCount = consecutiveRef.current + 1
          consecutiveRef.current = nextCount
          const reachedCutoff = nextCount >= maxConsecutiveNetworkErrors
          if (reachedCutoff) {
            cutoffRef.current = true
          }
          setConsecutiveNetworkErrors(nextCount)
          if (reachedCutoff) {
            setIsNetworkCutoff(true)
          }
          throw err
        }

        consecutiveRef.current = 0
        cutoffRef.current = false
        setConsecutiveNetworkErrors((prev) => (prev === 0 ? prev : 0))
        setIsNetworkCutoff((prev) => (prev ? false : prev))
        throw err
      }
    },
    [continuePollingOnError, isTransportError, maxConsecutiveNetworkErrors, queryFn],
  )

  const resolveRetryAfter = useCallback(
    (data: TData | undefined, error: TError | null): number | null => {
      const extracted = getRetryAfterSeconds
        ? getRetryAfterSeconds(data, error)
        : readDefaultRetryAfter(data, error)
      return extracted !== undefined ? readRetryAfterSeconds(extracted) : null
    },
    [getRetryAfterSeconds],
  )

  const query = useQuery<TData, TError>({
    queryKey,
    queryFn: wrappedQueryFn,
    enabled,
    retry: false,
    staleTime,
    ...(gcTime !== undefined ? { gcTime } : {}),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: (q) => {
      if (!enabled || cutoffRef.current) return false

      if (q.state.status === 'error' && q.state.error !== null) {
        const err = q.state.error
        const status = extractPollingErrorStatus(err)
        if (isAuthStoppingStatus(status)) return false
        if (continuePollingOnError?.(err)) {
          return resolvePollingIntervalMs(resolveRetryAfter(undefined, err), pollIntervalMs)
        }
        if (isTransportError(err)) {
          if (consecutiveRef.current >= maxConsecutiveNetworkErrors || cutoffRef.current) {
            return false
          }
          return computePollingBackoffMs(consecutiveRef.current, pollIntervalMs)
        }
        return false
      }

      if (q.state.status === 'success' && q.state.data !== undefined) {
        if (isTerminal?.(q.state.data)) return false
        return resolvePollingIntervalMs(resolveRetryAfter(q.state.data, null), pollIntervalMs)
      }

      return false
    },
  })

  const refetchRef = useRef<UseQueryResult<TData, TError>['refetch']>(() =>
    Promise.resolve({} as Awaited<ReturnType<UseQueryResult<TData, TError>['refetch']>>),
  )
  refetchRef.current = query.refetch

  const retryConnection = useCallback(() => {
    if (!enabledRef.current) return
    consecutiveRef.current = 0
    cutoffRef.current = false
    setConsecutiveNetworkErrors(0)
    setIsNetworkCutoff(false)
    void refetchRef.current()
  }, [])

  const errorStatus = query.error ? extractPollingErrorStatus(query.error) : null
  const isUnauthorized = query.isError && errorStatus === 401
  const isForbidden = query.isError && errorStatus === 403
  const isContinuedError =
    query.isError && query.error !== null && Boolean(continuePollingOnError?.(query.error))
  const isTransientTransportRetry =
    query.isError &&
    query.error !== null &&
    !isNetworkCutoff &&
    !isUnauthorized &&
    !isForbidden &&
    !isContinuedError &&
    isTransportError(query.error) &&
    consecutiveNetworkErrors > 0 &&
    consecutiveNetworkErrors < maxConsecutiveNetworkErrors
  const isErrorState =
    query.isError &&
    !isNetworkCutoff &&
    !isUnauthorized &&
    !isForbidden &&
    !isContinuedError &&
    !isTransientTransportRetry
  const isEmptyState =
    !isErrorState &&
    !isNetworkCutoff &&
    !isUnauthorized &&
    !isForbidden &&
    query.data !== undefined &&
    Boolean(isEmpty?.(query.data))

  let viewState: PollingViewState
  if (isNetworkCutoff) {
    viewState = 'networkCutoff'
  } else if (isForbidden) {
    viewState = 'forbidden'
  } else if (isUnauthorized) {
    viewState = 'unauthorized'
  } else if (isContinuedError) {
    viewState = 'loading'
  } else if (isErrorState) {
    viewState = 'error'
  } else if (query.isPending || query.data === undefined) {
    viewState = 'loading'
  } else if (isEmptyState) {
    viewState = 'empty'
  } else {
    viewState = 'nominal'
  }

  const isTerminalReached = query.data !== undefined && Boolean(isTerminal?.(query.data))
  const isPollingActive =
    enabled &&
    !isNetworkCutoff &&
    !isUnauthorized &&
    !isForbidden &&
    !isErrorState &&
    !isTerminalReached &&
    (query.status !== 'pending' || query.isFetching || isTransientTransportRetry)

  return {
    data: query.data,
    error: query.error ?? null,
    viewState,
    isLoading:
      query.isLoading ||
      ((isContinuedError || isTransientTransportRetry) && query.data === undefined),
    isFetching: query.isFetching,
    isEmpty: isEmptyState,
    isError: isErrorState,
    isUnauthorized,
    isForbidden,
    isNetworkCutoff,
    isPollingActive,
    consecutiveNetworkErrors,
    refetch: query.refetch,
    retryConnection,
  }
}
