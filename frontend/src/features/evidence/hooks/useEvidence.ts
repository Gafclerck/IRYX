import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import {
  extractPollingErrorStatus,
  usePollingQuery,
} from '../../../api/polling'
import type {
  EvidenceIngestionStatusResponse,
  EvidenceInventoryItem,
  EvidenceListResponse,
  EvidenceRead,
} from '../types'
import {
  getEvidences,
  getEvidenceIngestionStatus,
  EvidenceApiError,
} from '../services/evidenceService'
import {
  ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
  DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  formatIngestionStatus,
} from '../constants'

export interface UseEvidenceOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

export interface UseEvidenceReturn {
  readonly evidences: readonly EvidenceInventoryItem[]
  readonly total: number
  readonly isLoading: boolean
  readonly isFetching: boolean
  readonly isError: boolean
  readonly error: Error | EvidenceApiError | null
  readonly isForbidden: boolean
  readonly isNetworkCutoff: boolean
  readonly hasIntegrityEvidence: boolean
  readonly refetch: () => Promise<void>
  readonly retryConnection: () => void
}

interface IngestionPollResult {
  readonly byId: Readonly<Record<string, EvidenceIngestionStatusResponse>>
  readonly retryAfterSeconds: number
  readonly allTerminal: boolean
}

function isEvidenceTransportError(error: unknown): boolean {
  const status = extractPollingErrorStatus(error)
  return status === 0 || status >= 500
}

/**
 * Hook de consultation de l'inventaire des preuves et suivi par scrutation (Story 13.1 / F3.2).
 * Migré vers TanStack Query + `usePollingQuery` (ADR-0008 & DP-05) sans effet secondaire circulaire.
 */
export function useEvidence({ caseId, enabled = true }: UseEvidenceOptions): UseEvidenceReturn {
  const isQueryEnabled = Boolean(caseId && enabled)

  const listQuery = useQuery<EvidenceListResponse, EvidenceApiError | Error>({
    queryKey: queryKeys.evidence.list(caseId),
    queryFn: () => getEvidences(caseId),
    enabled: isQueryEnabled,
    retry: false,
    staleTime: 0,
  })

  const listErrorStatus = extractPollingErrorStatus(listQuery.error)
  const isListForbidden = listErrorStatus === 403

  const pendingIds = useMemo(() => {
    const items = listQuery.data?.items ?? []
    return items.filter((raw) => !raw.sha256).map((raw) => raw.id)
  }, [listQuery.data])

  const statusPoll = usePollingQuery<IngestionPollResult, EvidenceApiError | Error>({
    queryKey: [...queryKeys.evidence.byCase(caseId), 'ingestion-poll', pendingIds],
    enabled: Boolean(isQueryEnabled && listQuery.isSuccess && !isListForbidden && pendingIds.length > 0),
    queryFn: async () => {
      const results = await Promise.all(
        pendingIds.map(async (evidenceId) => {
          const res = await getEvidenceIngestionStatus(caseId, evidenceId)
          return { evidenceId, ...res }
        }),
      )

      const byId: Record<string, EvidenceIngestionStatusResponse> = {}
      let minRetry = ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS
      let allTerminal = true

      for (const entry of results) {
        byId[entry.evidenceId] = entry.data
        if (entry.retryAfterSeconds > 0 && entry.retryAfterSeconds < minRetry) {
          minRetry = entry.retryAfterSeconds
        }
        const statusInfo = formatIngestionStatus(entry.data.status)
        if (!statusInfo.isTerminal) {
          allTerminal = false
        }
      }

      return {
        byId,
        retryAfterSeconds: minRetry,
        allTerminal,
      }
    },
    isTerminal: (data) => data.allTerminal,
    getRetryAfterSeconds: (data) => data?.retryAfterSeconds,
    isTransportError: isEvidenceTransportError,
    maxConsecutiveNetworkErrors: DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  })

  const evidences: EvidenceInventoryItem[] = useMemo(() => {
    const rawItems: readonly EvidenceRead[] = listQuery.data?.items ?? []
    const statusMap = statusPoll.data?.byId ?? {}

    return rawItems.map((raw) => {
      const polled = statusMap[raw.id]
      if (polled) {
        const info = formatIngestionStatus(polled.status)
        return {
          ...raw,
          sha256: polled.sha256 ?? raw.sha256,
          detected_type: polled.detected_type ?? raw.detected_type,
          ingestionStatus: polled.status,
          ingestionProgress: polled.progress,
          ingestionErrorMessage: polled.error_message ?? null,
          isPollingActive: !info.isTerminal && !statusPoll.isNetworkCutoff,
        }
      }

      const initialStatus = raw.sha256 ? 'completed' : 'pending'
      const info = formatIngestionStatus(initialStatus)
      return {
        ...raw,
        ingestionStatus: initialStatus,
        ingestionProgress: initialStatus === 'completed' ? 100 : 0,
        ingestionErrorMessage: null,
        isPollingActive: !info.isTerminal && !statusPoll.isNetworkCutoff,
      }
    })
  }, [listQuery.data, statusPoll.data, statusPoll.isNetworkCutoff])

  const total = listQuery.data
    ? listQuery.data.total_items || listQuery.data.total || listQuery.data.items.length
    : 0

  const isForbidden = isListForbidden || statusPoll.isForbidden
  const hasIntegrityEvidence = evidences.some((item) => item.ingestionStatus === 'completed')

  const refetch = useCallback(async () => {
    await listQuery.refetch()
    if (pendingIds.length > 0) {
      await statusPoll.refetch()
    }
  }, [listQuery, pendingIds.length, statusPoll])

  const retryConnection = useCallback(() => {
    statusPoll.retryConnection()
    if (listQuery.isError) {
      void listQuery.refetch()
    }
  }, [listQuery, statusPoll])

  return {
    evidences,
    total,
    isLoading: isQueryEnabled ? listQuery.isLoading : false,
    isFetching: listQuery.isFetching || statusPoll.isFetching,
    isError: listQuery.isError,
    error: listQuery.error ?? statusPoll.error,
    isForbidden,
    isNetworkCutoff: statusPoll.isNetworkCutoff,
    hasIntegrityEvidence,
    refetch,
    retryConnection,
  }
}
