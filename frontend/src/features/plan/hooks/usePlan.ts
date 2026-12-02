import { useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
  DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  extractPollingErrorStatus,
  usePollingQuery,
} from '../../../api/polling'
import { queryKeys } from '../../../app/queryKeys'
import {
  PLAN_NOT_FOUND_CODE,
  formatInvestigationStatus,
  isPlanAlreadyValidated,
} from '../constants'
import { PlanApiError, getInvestigationPlan, getInvestigationRuns } from '../services/planService'
import type { InvestigationPlan, InvestigationRunOut, PlanViewState } from '../types'

export interface UsePlanOptions {
  readonly caseId: string
  readonly enabled?: boolean
  readonly forcePolling?: boolean
  /**
   * Réservé aux tests automatisés : raccourcit la cadence sans modifier la règle de
   * production, qui reste exclusivement pilotée par Retry-After / ADR-0008.
   */
  readonly pollIntervalMs?: number
}

export interface UsePlanReturn {
  readonly state: PlanViewState
  readonly plan: InvestigationPlan | null
  readonly run: InvestigationRunOut | null
  readonly statusLabel: string | null
  readonly errorMessage: string | null
  readonly isFetching: boolean
  readonly isNetworkCutoff: boolean
  readonly refetch: () => void
  readonly retryConnection: () => void
}

interface PlanPollData {
  readonly kind: 'not_started' | 'planning' | 'ready' | 'empty' | 'validated'
  readonly run: InvestigationRunOut | null
  readonly plan: InvestigationPlan | null
  readonly retryAfterSeconds: number | null
}

function selectLatestRun(runs: readonly InvestigationRunOut[]): InvestigationRunOut | null {
  if (runs.length === 0) return null
  return (
    [...runs].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0] ?? null
  )
}

/**
 * Consultation du plan proposé par le Planner avec scrutation de l'état d'élaboration
 * (Story 13.2 / F4.1, FR-PLAN-01, ADR-0008, DP-05).
 * Migré vers TanStack Query + `usePollingQuery`.
 */
export function usePlan({
  caseId,
  enabled = true,
  forcePolling = false,
  pollIntervalMs,
}: UsePlanOptions): UsePlanReturn {
  const queryClient = useQueryClient()
  const isQueryEnabled = Boolean(caseId && enabled)

  const poll = usePollingQuery<PlanPollData, PlanApiError | Error>({
    queryKey: queryKeys.plan.active(caseId),
    enabled: isQueryEnabled,
    queryFn: async () => {
      const runsResponse = await getInvestigationRuns(caseId)
      const latestRun = selectLatestRun(runsResponse.data)
      queryClient.setQueryData(queryKeys.run.latest(caseId), latestRun)

      if (!latestRun) {
        return {
          kind: 'not_started',
          run: null,
          plan: null,
          retryAfterSeconds: null,
        }
      }

      if (latestRun.status === 'failed') {
        throw new PlanApiError(
          'La phase de planification a échoué côté serveur. Consultez les journaux du worker ou relancez l’analyse.',
          500,
        )
      }

      if (
        latestRun.status === 'paused' &&
        (latestRun.current_phase === 'planner' || latestRun.current_phase === 'planning')
      ) {
        return {
          kind: 'empty',
          run: latestRun,
          plan: null,
          retryAfterSeconds: null,
        }
      }

      try {
        const planResponse = await getInvestigationPlan(caseId, latestRun.id)
        const kind: PlanPollData['kind'] = isPlanAlreadyValidated(latestRun)
          ? 'validated'
          : planResponse.data.steps.length === 0
            ? 'empty'
            : 'ready'

        return {
          kind,
          run: latestRun,
          plan: planResponse.data,
          retryAfterSeconds: planResponse.retryAfterSeconds,
        }
      } catch (err) {
        const apiError = err as PlanApiError
        if (apiError.status === 404 && apiError.code === PLAN_NOT_FOUND_CODE) {
          return {
            kind: 'planning',
            run: latestRun,
            plan: null,
            retryAfterSeconds:
              apiError.retryAfterSeconds ?? ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
          }
        }
        throw err
      }
    },
    isTerminal: (data) => data.kind !== 'planning' && !forcePolling,
    getRetryAfterSeconds: (data) => data?.retryAfterSeconds,
    pollIntervalMs,
    maxConsecutiveNetworkErrors: DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  })

  const state: PlanViewState = useMemo(() => {
    if (!isQueryEnabled) return 'loading'
    if (poll.isLoading && !poll.data) return 'loading'
    if (poll.isForbidden || extractPollingErrorStatus(poll.error) === 403) return 'forbidden'
    if (poll.isNetworkCutoff || poll.isError) return 'error'
    return poll.data?.kind ?? 'loading'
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

  const refetch = useCallback(() => {
    poll.retryConnection()
  }, [poll])

  const retryConnection = useCallback(() => {
    poll.retryConnection()
  }, [poll])

  const run = poll.data?.run ?? null
  const plan = poll.data?.plan ?? null

  return {
    state,
    plan,
    run,
    statusLabel: run ? formatInvestigationStatus(run.status).label : null,
    errorMessage,
    isFetching: poll.isFetching,
    isNetworkCutoff: poll.isNetworkCutoff,
    refetch,
    retryConnection,
  }
}
