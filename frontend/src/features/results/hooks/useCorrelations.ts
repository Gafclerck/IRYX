import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { getTimelineCorrelations, TimelineApiError } from '../services/timelineService'
import type { CorrelationGroupOut, TimelineCorrelationsResponse } from '../types'

export interface UseCorrelationsOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

export interface UseCorrelationsReturn {
  readonly groups: readonly CorrelationGroupOut[]
  readonly isLoading: boolean
  readonly isFetching: boolean
  readonly isError: boolean
  readonly isForbidden: boolean
  readonly errorMessage: string | null
  readonly refetch: () => void
}

export function useCorrelations({
  caseId,
  enabled = true,
}: UseCorrelationsOptions): UseCorrelationsReturn {
  const isQueryEnabled = Boolean(enabled && caseId)

  const query = useQuery<TimelineCorrelationsResponse, TimelineApiError | Error>({
    queryKey: queryKeys.results.correlations(caseId),
    queryFn: () => getTimelineCorrelations(caseId),
    enabled: isQueryEnabled,
    retry: false,
    staleTime: 0,
  })

  const { refetch: queryRefetch } = query
  const apiError = query.error as TimelineApiError | null

  const groups = useMemo(() => {
    if (!query.data) return []
    return query.data.correlations ?? query.data.groups ?? query.data.items ?? []
  }, [query.data])

  const refetch = useCallback(() => {
    void queryRefetch()
  }, [queryRefetch])

  return {
    groups,
    isLoading: isQueryEnabled ? query.isLoading : false,
    isFetching: query.isFetching,
    isError: query.isError,
    isForbidden: query.isError && apiError?.status === 403,
    errorMessage: query.isError
      ? (apiError?.message ?? 'Erreur lors du chargement des corrélations.')
      : null,
    refetch,
  }
}
