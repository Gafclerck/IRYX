import { useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { getResultsFindings, TimelineApiError } from '../services/timelineService'
import type { FindingListResponse, FindingOut } from '../types'

export interface UseResultsFindingsOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

export interface UseResultsFindingsReturn {
  readonly findings: readonly FindingOut[]
  readonly isLoading: boolean
  readonly isFetching: boolean
  readonly isError: boolean
  readonly isForbidden: boolean
  readonly errorMessage: string | null
  readonly refetch: () => void
}

export function useResultsFindings({
  caseId,
  enabled = true,
}: UseResultsFindingsOptions): UseResultsFindingsReturn {
  const isQueryEnabled = Boolean(enabled && caseId)

  const query = useQuery<FindingListResponse, TimelineApiError | Error>({
    queryKey: queryKeys.review.findings(caseId, { limit: 100, offset: 0 }),
    queryFn: () => getResultsFindings(caseId),
    enabled: isQueryEnabled,
    retry: false,
    staleTime: 0,
  })

  const { refetch: queryRefetch } = query
  const apiError = query.error as TimelineApiError | null

  const findings = useMemo(() => query.data?.items ?? [], [query.data])

  const refetch = useCallback(() => {
    void queryRefetch()
  }, [queryRefetch])

  return {
    findings,
    isLoading: isQueryEnabled ? query.isLoading : false,
    isFetching: query.isFetching,
    isError: query.isError,
    isForbidden: query.isError && apiError?.status === 403,
    errorMessage: query.isError
      ? (apiError?.message ?? 'Erreur lors du chargement des hypothèses.')
      : null,
    refetch,
  }
}
