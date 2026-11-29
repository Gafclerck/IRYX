import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { AUDIT_ERROR_FALLBACK, AUDIT_PAGE_SIZE } from '../constants'
import { AuditApiError, getAuditTrail } from '../services/auditService'
import {
  EMPTY_AUDIT_FILTERS,
  type AuditEventListResponse,
  type AuditEventOut,
  type AuditFilters,
  type AuditViewState,
} from '../types'

export interface UseAuditTrailOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

export interface UseAuditTrailReturn {
  readonly state: AuditViewState
  readonly events: readonly AuditEventOut[]
  readonly filteredEvents: readonly AuditEventOut[]
  readonly availableActions: readonly string[]
  readonly filters: AuditFilters
  readonly totalItems: number
  readonly page: number
  readonly offset: number
  readonly hasMore: boolean
  readonly errorMessage: string | null
  readonly isFetching: boolean
  readonly setSearchFilter: (search: string) => void
  readonly setActionFilter: (action: string) => void
  readonly resetFilters: () => void
  readonly goToNextPage: () => void
  readonly goToPreviousPage: () => void
  readonly refetch: () => void
}

function sortChronologically(items: readonly AuditEventOut[]): readonly AuditEventOut[] {
  return [...items].sort((a, b) => {
    const timeA = Date.parse(a.created_at)
    const timeB = Date.parse(b.created_at)
    if (Number.isNaN(timeA) || Number.isNaN(timeB)) {
      return a.created_at.localeCompare(b.created_at)
    }
    return timeA - timeB
  })
}

/**
 * Consultation paginée (blocs de 100, offset, has_more) et filtrée de la piste d'audit (Story 15.1).
 */
export function useAuditTrail({
  caseId,
  enabled = true,
}: UseAuditTrailOptions): UseAuditTrailReturn {
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState<AuditFilters>(EMPTY_AUDIT_FILTERS)
  const prevCaseIdRef = useRef(caseId)

  useEffect(() => {
    if (prevCaseIdRef.current !== caseId) {
      prevCaseIdRef.current = caseId
      setPage(1)
      setFilters(EMPTY_AUDIT_FILTERS)
    }
  }, [caseId])

  const offset = (page - 1) * AUDIT_PAGE_SIZE
  const isQueryEnabled = Boolean(enabled && caseId)

  const query = useQuery<AuditEventListResponse, AuditApiError | Error>({
    queryKey: queryKeys.audit.trail(caseId, {
      limit: AUDIT_PAGE_SIZE,
      offset,
    }),
    queryFn: () => getAuditTrail(caseId, { limit: AUDIT_PAGE_SIZE, offset }),
    enabled: isQueryEnabled,
    retry: false,
    staleTime: 0,
  })

  const { refetch: queryRefetch } = query

  const block = query.data ?? null
  const events = useMemo(() => sortChronologically(block?.items ?? []), [block])

  const availableActions = useMemo(() => {
    const set = new Set<string>()
    for (const item of events) {
      if (item.action) set.add(item.action)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [events])

  const filteredEvents = useMemo(() => {
    const searchNorm = filters.search.trim().toLowerCase()
    const actionNorm = filters.action.trim()
    return events.filter((event) => {
      if (actionNorm && event.action !== actionNorm) {
        return false
      }
      if (!searchNorm) {
        return true
      }
      const haystack = [
        event.action,
        event.actor_id ?? '',
        event.target_type,
        event.target_id,
        event.payload_hash,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(searchNorm)
    })
  }, [events, filters.action, filters.search])

  const apiError = query.error as AuditApiError | null
  const state: AuditViewState = useMemo(() => {
    if (!isQueryEnabled || query.isPending || (query.isFetching && !block)) {
      return 'loading'
    }
    if (query.isError) {
      if (apiError?.status === 403) {
        return 'forbidden'
      }
      return 'error'
    }
    if (events.length === 0) {
      return 'empty'
    }
    return 'ready'
  }, [
    apiError?.status,
    block,
    events.length,
    isQueryEnabled,
    query.isError,
    query.isFetching,
    query.isPending,
  ])

  const hasMore = Boolean(block?.has_more)
  const totalItems = block?.total_items ?? block?.total ?? events.length

  const setSearchFilter = useCallback((search: string) => {
    setFilters((prev) => ({ ...prev, search }))
  }, [])

  const setActionFilter = useCallback((action: string) => {
    setFilters((prev) => ({ ...prev, action }))
  }, [])

  const resetFilters = useCallback(() => {
    setFilters(EMPTY_AUDIT_FILTERS)
  }, [])

  const goToNextPage = useCallback(() => {
    if (!hasMore) return
    setPage((prev) => prev + 1)
  }, [hasMore])

  const goToPreviousPage = useCallback(() => {
    setPage((prev) => (prev > 1 ? prev - 1 : 1))
  }, [])

  const refetch = useCallback(() => {
    void queryRefetch()
  }, [queryRefetch])

  return {
    state,
    events,
    filteredEvents,
    availableActions,
    filters,
    totalItems,
    page,
    offset,
    hasMore,
    errorMessage: query.isError ? (apiError?.message ?? AUDIT_ERROR_FALLBACK) : null,
    isFetching: query.isFetching,
    setSearchFilter,
    setActionFilter,
    resetFilters,
    goToNextPage,
    goToPreviousPage,
    refetch,
  }
}
