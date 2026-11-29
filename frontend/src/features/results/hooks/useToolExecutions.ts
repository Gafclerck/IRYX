import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { getToolExecutions, TimelineApiError } from '../services/timelineService'
import type { ToolExecutionListResponse, ToolExecutionRead } from '../types'

export interface UseToolExecutionsOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

export interface UseToolExecutionsReturn {
  readonly executions: readonly ToolExecutionRead[]
  readonly isLoading: boolean
  readonly isFetching: boolean
  readonly isError: boolean
  readonly isForbidden: boolean
  readonly errorMessage: string | null
  readonly refetch: () => void
}

export function useToolExecutions({
  caseId,
  enabled = true,
}: UseToolExecutionsOptions): UseToolExecutionsReturn {
  const isQueryEnabled = Boolean(enabled && caseId)

  const query = useQuery<ToolExecutionListResponse, TimelineApiError | Error>({
    queryKey: queryKeys.results.toolExecutions(caseId, { limit: 50, offset: 0 }),
    queryFn: () => getToolExecutions(caseId, { limit: 50, offset: 0 }),
    enabled: isQueryEnabled,
    retry: false,
    staleTime: 0,
  })

  const { refetch: queryRefetch } = query
  const apiError = query.error as TimelineApiError | null

  const executions = useMemo(() => query.data?.items ?? [], [query.data])

  const refetch = useCallback(() => {
    void queryRefetch()
  }, [queryRefetch])

  return {
    executions,
    isLoading: isQueryEnabled ? query.isLoading : false,
    isFetching: query.isFetching,
    isError: query.isError,
    isForbidden: query.isError && apiError?.status === 403,
    errorMessage: query.isError
      ? (apiError?.message ?? "Erreur lors du chargement des exécutions d'outils.")
      : null,
    refetch,
  }
}
