import { useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
  DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  extractPollingErrorStatus,
  usePollingQuery,
} from '../../../api/polling'
import { queryKeys } from '../../../app/queryKeys'
import { getInvestigationRuns } from '../../plan/services/planService'
import {
  deriveActivityEntries,
  deriveAgentCards,
  formatRunStatus,
  resolveRunViewState,
} from '../constants'
import { getInvestigationRun, RunApiError } from '../services/runService'
import type { ActivityEntry, AgentCardData, InvestigationRunOut, RunViewState } from '../types'

export interface UseRunSupervisionOptions {
  readonly caseId: string
  readonly enabled?: boolean
  readonly pollIntervalMs?: number
}

export interface UseRunSupervisionReturn {
  readonly state: RunViewState
  readonly run: InvestigationRunOut | null
  readonly statusLabel: string | null
  readonly errorMessage: string | null
  readonly isFetching: boolean
  readonly isNetworkCutoff: boolean
  readonly lastUpdatedAt: string | null
  readonly agentCards: readonly AgentCardData[]
  readonly activityEntries: readonly ActivityEntry[]
  readonly refetch: () => void
  readonly retryConnection: () => void
}

interface RunPollData {
  readonly run: InvestigationRunOut | null
  readonly viewState: RunViewState
  readonly retryAfterSeconds: number
  readonly polledAt: string
}

function selectLatestRun(runs: readonly InvestigationRunOut[]): InvestigationRunOut | null {
  if (runs.length === 0) return null
  return (
    [...runs].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0] ?? null
  )
}

function isTerminalViewState(state: RunViewState): boolean {
  return (
    state === 'completed' ||
    state === 'failed' ||
    state === 'canceled' ||
    state === 'unknown' ||
    state === 'error' ||
    state === 'forbidden'
  )
}

/**
 * Console de supervision temps réel des agents par scrutation TanStack Query (Story 13.3 / F4.3).
 * Respecte ADR-0008 (Retry-After + recul exponentiel) et DP-05 (coupure réseau).
 */
export function useRunSupervision({
  caseId,
  enabled = true,
  pollIntervalMs,
}: UseRunSupervisionOptions): UseRunSupervisionReturn {
  const queryClient = useQueryClient()
  const isQueryEnabled = Boolean(caseId && enabled)

  const poll = usePollingQuery<RunPollData, RunApiError | Error>({
    queryKey: [...queryKeys.run.byCase(caseId), 'supervision'],
    enabled: isQueryEnabled,
    queryFn: async () => {
      const runsResponse = await getInvestigationRuns(caseId)
      const latestRun = selectLatestRun(runsResponse.data)
      if (!latestRun) {
        queryClient.setQueryData(queryKeys.run.latest(caseId), null)
        return {
          run: null,
          viewState: 'waiting',
          retryAfterSeconds:
            runsResponse.retryAfterSeconds ?? ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
          polledAt: new Date().toISOString(),
        }
      }

      const detailResponse = await getInvestigationRun(caseId, latestRun.id)
      queryClient.setQueryData(queryKeys.run.latest(caseId), detailResponse.data)
      return {
        run: detailResponse.data,
        viewState: resolveRunViewState(detailResponse.data),
        retryAfterSeconds: detailResponse.retryAfterSeconds,
        polledAt: detailResponse.data.updated_at ?? new Date().toISOString(),
      }
    },
    isTerminal: (data) => isTerminalViewState(data.viewState),
    getRetryAfterSeconds: (data) => data?.retryAfterSeconds,
    pollIntervalMs,
    maxConsecutiveNetworkErrors: DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  })

  const state: RunViewState = useMemo(() => {
    if (!isQueryEnabled) return 'loading'
    if (poll.isLoading && !poll.data) return 'loading'
    if (poll.isForbidden || extractPollingErrorStatus(poll.error) === 403) return 'forbidden'
    if (poll.isNetworkCutoff) return 'networkCutoff'
    if (poll.isError) return 'error'
    return poll.data?.viewState ?? 'loading'
  }, [
    isQueryEnabled,
    poll.data,
    poll.error,
    poll.isError,
    poll.isForbidden,
    poll.isLoading,
    poll.isNetworkCutoff,
  ])

  const errorMessage = useMemo(() => {
    if (poll.isNetworkCutoff) {
      return 'Connexion interrompue. La scrutation a été arrêtée (DP-05).'
    }
    if (poll.isError && poll.error) {
      return poll.error.message
    }
    return null
  }, [poll.error, poll.isError, poll.isNetworkCutoff])

  const run = poll.data?.run ?? null
  const agentCards = useMemo(() => deriveAgentCards(run), [run])
  const activityEntries = useMemo(() => deriveActivityEntries(run), [run])

  const refetch = useCallback(() => {
    poll.retryConnection()
  }, [poll])

  const retryConnection = useCallback(() => {
    poll.retryConnection()
  }, [poll])

  return {
    state,
    run,
    statusLabel: run ? formatRunStatus(run.status).label : null,
    errorMessage,
    isFetching: poll.isFetching,
    isNetworkCutoff: poll.isNetworkCutoff,
    lastUpdatedAt: poll.data?.polledAt ?? run?.updated_at ?? null,
    agentCards,
    activityEntries,
    refetch,
    retryConnection,
  }
}
