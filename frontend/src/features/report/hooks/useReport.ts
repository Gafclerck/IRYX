import { useCallback, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
  DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  extractPollingErrorStatus,
  usePollingQuery,
} from '../../../api/polling'
import { queryKeys } from '../../../app/queryKeys'
import { getInvestigationRuns } from '../../plan/services/planService'
import { formatReportStatus, REPORT_NETWORK_CUTOFF_MESSAGE } from '../constants'
import { getReports, ReportApiError } from '../services/reportService'
import type { ReportFormatFilter, ReportListResponse, ReportOut, ReportViewState } from '../types'

export interface UseReportOptions {
  readonly caseId: string
  readonly enabled?: boolean
  readonly pollIntervalMs?: number
}

export interface UseReportReturn {
  readonly state: ReportViewState
  readonly reports: readonly ReportOut[]
  readonly selectedReport: ReportOut | null
  readonly formatFilter: ReportFormatFilter
  readonly statusLabel: string | null
  readonly errorMessage: string | null
  readonly isFetching: boolean
  readonly isNetworkCutoff: boolean
  readonly selectReport: (reportId: string) => void
  readonly setFormatFilter: (format: ReportFormatFilter) => void
  readonly retryConnection: () => void
  readonly refetch: () => void
}

interface ReportsPollData {
  readonly list: ReportListResponse
  readonly retryAfterSeconds: number
  readonly hasDraft: boolean
  readonly isRunReporting: boolean
}

function sortReportsNewestFirst(items: readonly ReportOut[]): readonly ReportOut[] {
  return [...items].sort((a, b) => {
    if (b.version !== a.version) return b.version - a.version
    return String(b.created_at).localeCompare(String(a.created_at))
  })
}

/**
 * Consultation de l'historique et de l'aperçu des rapports scellés sous TanStack Query (Story 14.3).
 * Scrutation ADR-0008 / DP-05 active tant qu'un rapport est en cours de compilation (`draft` ou phase `reporting`).
 */
export function useReport({
  caseId,
  enabled = true,
  pollIntervalMs,
}: UseReportOptions): UseReportReturn {
  const queryClient = useQueryClient()
  const [formatFilter, setFormatFilterState] = useState<ReportFormatFilter>('all')
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null)
  const isQueryEnabled = Boolean(caseId && enabled)

  const poll = usePollingQuery<ReportsPollData, ReportApiError | Error>({
    queryKey: queryKeys.report.filteredList(caseId, formatFilter),
    enabled: isQueryEnabled,
    queryFn: async () => {
      const [{ data, retryAfterSeconds }, runsRes] = await Promise.all([
        getReports(caseId, {
          format: formatFilter === 'all' ? undefined : formatFilter,
          limit: 50,
          offset: 0,
        }),
        getInvestigationRuns(caseId).catch(() => null),
      ])
      const runs = runsRes?.data ?? []
      const latestRun =
        [...runs].sort((a, b) =>
          String(b.started_at).localeCompare(String(a.started_at)),
        )[0] ?? null
      if (runsRes) {
        queryClient.setQueryData(queryKeys.run.latest(caseId), latestRun)
      }
      const isRunReporting = Boolean(
        latestRun && latestRun.status === 'running' && latestRun.current_phase === 'reporting',
      )
      const hasDraft = data.items.some((item) => item.status === 'draft')
      return {
        list: data,
        retryAfterSeconds: retryAfterSeconds ?? ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
        hasDraft,
        isRunReporting,
      }
    },
    isTerminal: (data) => {
      if (data.hasDraft || data.isRunReporting) return false
      return true
    },
    getRetryAfterSeconds: (data) => data?.retryAfterSeconds,
    pollIntervalMs,
    maxConsecutiveNetworkErrors: DP05_MAX_CONSECUTIVE_NETWORK_ERRORS,
  })

  const isRunReporting = poll.data?.isRunReporting ?? false

  const reports = useMemo(() => sortReportsNewestFirst(poll.data?.list.items ?? []), [poll.data])

  const selectedReport = useMemo(() => {
    if (reports.length === 0) return null
    if (selectedReportId) {
      const match = reports.find((r) => r.id === selectedReportId)
      if (match) return match
    }
    return reports[0] ?? null
  }, [reports, selectedReportId])

  const selectedStatusInfo = useMemo(
    () => (selectedReport ? formatReportStatus(selectedReport.status) : null),
    [selectedReport],
  )

  const state: ReportViewState = useMemo(() => {
    if (!isQueryEnabled || (poll.isLoading && !poll.data)) return 'loading'
    if (poll.isForbidden || extractPollingErrorStatus(poll.error) === 403) return 'forbidden'
    if (poll.isNetworkCutoff) return 'networkCutoff'
    if (poll.isError) return 'error'
    if (reports.length === 0) {
      return isRunReporting ? 'generating' : 'empty'
    }
    if (selectedReport && selectedStatusInfo && !selectedStatusInfo.isKnown) {
      return 'unknown'
    }
    if (selectedReport?.status === 'draft') {
      return 'generating'
    }
    return 'ready'
  }, [
    isQueryEnabled,
    isRunReporting,
    poll.data,
    poll.error,
    poll.isError,
    poll.isForbidden,
    poll.isLoading,
    poll.isNetworkCutoff,
    reports.length,
    selectedReport,
    selectedStatusInfo,
  ])

  const { refetch: pollRefetch, retryConnection: pollRetryConnection } = poll

  const selectReport = useCallback((reportId: string) => {
    setSelectedReportId(reportId)
  }, [])

  const setFormatFilter = useCallback((nextFormat: ReportFormatFilter) => {
    setFormatFilterState(nextFormat)
    setSelectedReportId(null)
  }, [])

  const retryConnection = useCallback(() => {
    pollRetryConnection()
  }, [pollRetryConnection])

  const refetch = useCallback(() => {
    void pollRefetch()
  }, [pollRefetch])

  return {
    state,
    reports,
    selectedReport,
    formatFilter,
    statusLabel: selectedStatusInfo?.label ?? null,
    errorMessage: poll.isNetworkCutoff
      ? REPORT_NETWORK_CUTOFF_MESSAGE
      : poll.isError && poll.error
        ? poll.error.message
        : null,
    isFetching: poll.isFetching,
    isNetworkCutoff: poll.isNetworkCutoff,
    selectReport,
    setFormatFilter,
    retryConnection,
    refetch,
  }
}
