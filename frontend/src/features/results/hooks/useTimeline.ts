import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { TIMELINE_PAGE_SIZE } from '../constants'
import { getTimelineBlock, TimelineApiError } from '../services/timelineService'
import {
  EMPTY_TIMELINE_FILTERS,
  type TimelineEntry,
  type TimelineFilters,
  type TimelineListResponse,
  type TimelineViewState,
} from '../types'
import { buildTimelineEntries } from '../utils/timelineEntry'

export interface UseTimelineOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

export interface UseTimelineReturn {
  readonly state: TimelineViewState
  readonly block: TimelineListResponse | null
  readonly entries: readonly TimelineEntry[]
  readonly errorMessage: string | null
  readonly isFetching: boolean
  readonly filters: TimelineFilters
  readonly page: number
  readonly hasMore: boolean
  readonly applyFilters: (filters: TimelineFilters) => void
  readonly resetFilters: () => void
  readonly goToNextBlock: () => void
  readonly goToPreviousBlock: () => void
  readonly refetch: () => void
}

/**
 * Chronologie unifiée par pagination serveur stricte sous TanStack Query (Story 14.1, DP-01).
 * Un seul bloc de 100 événements est conservé à la fois ; les filtres sont transmis au serveur
 * et maintenus lors des changements de bloc et des changements d'onglets.
 */
export function useTimeline({ caseId, enabled = true }: UseTimelineOptions): UseTimelineReturn {
  const [filters, setFilters] = useState<TimelineFilters>(EMPTY_TIMELINE_FILTERS)
  const [page, setPage] = useState(1)
  const prevCaseIdRef = useRef(caseId)

  useEffect(() => {
    if (prevCaseIdRef.current !== caseId) {
      prevCaseIdRef.current = caseId
      setFilters(EMPTY_TIMELINE_FILTERS)
      setPage(1)
    }
  }, [caseId])

  const offset = (page - 1) * TIMELINE_PAGE_SIZE
  const isQueryEnabled = Boolean(enabled && caseId)

  const query = useQuery<TimelineListResponse, TimelineApiError | Error>({
    queryKey: queryKeys.results.timeline(caseId, {
      limit: TIMELINE_PAGE_SIZE,
      offset,
      sourceId: filters.sourceId,
      startDate: filters.startDate,
      endDate: filters.endDate,
    }),
    queryFn: () => getTimelineBlock({ caseId, offset, filters }),
    enabled: isQueryEnabled,
    retry: false,
    staleTime: 0,
  })

  const { refetch: queryRefetch } = query

  const block = query.data ?? null
  const rawItems = useMemo(() => block?.items ?? block?.events ?? [], [block])
  const entries = useMemo(() => buildTimelineEntries(rawItems), [rawItems])

  const apiError = query.error as TimelineApiError | null
  const state: TimelineViewState = useMemo(() => {
    if (!isQueryEnabled || query.isPending || query.isFetching) return 'loading'
    if (query.isError) {
      return apiError?.status === 403 ? 'forbidden' : 'error'
    }
    if (!block || rawItems.length === 0) return 'empty'
    return 'success'
  }, [
    apiError?.status,
    block,
    isQueryEnabled,
    query.isError,
    query.isFetching,
    query.isPending,
    rawItems.length,
  ])

  const errorMessage = query.isError
    ? (apiError?.message ?? 'Échec de la récupération de la chronologie.')
    : null

  const applyFilters = useCallback((nextFilters: TimelineFilters) => {
    setFilters(nextFilters)
    setPage(1)
  }, [])

  const resetFilters = useCallback(() => {
    const alreadyEmpty = page === 1 && !filters.sourceId && !filters.startDate && !filters.endDate
    setFilters(EMPTY_TIMELINE_FILTERS)
    setPage(1)
    if (alreadyEmpty) {
      void queryRefetch()
    }
  }, [filters.endDate, filters.sourceId, filters.startDate, page, queryRefetch])

  const goToNextBlock = useCallback(() => {
    setPage((current) => current + 1)
  }, [])

  const goToPreviousBlock = useCallback(() => {
    setPage((current) => Math.max(1, current - 1))
  }, [])

  const refetch = useCallback(() => {
    void queryRefetch()
  }, [queryRefetch])

  return {
    state,
    block,
    entries,
    errorMessage,
    isFetching: query.isFetching,
    filters,
    page,
    hasMore: block?.has_more ?? false,
    applyFilters,
    resetFilters,
    goToNextBlock,
    goToPreviousBlock,
    refetch,
  }
}
