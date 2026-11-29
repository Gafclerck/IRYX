import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { formatInvestigationStatus } from '../../plan/constants'
import { getInvestigationRuns } from '../../plan/services/planService'
import type { InvestigationRunOut, ResultsStatusInfo } from '../types'

export interface UseResultsStatusOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

const INITIAL_STATUS: ResultsStatusInfo = {
  statusLabel: null,
  isUnknown: false,
  failedPhases: [],
}

function selectLatestRun(runs: readonly InvestigationRunOut[]): InvestigationRunOut | null {
  return (
    [...runs].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0] ?? null
  )
}

/**
 * État de la session d'investigation associée aux résultats sous TanStack Query (Story 14.1).
 */
export function useResultsStatus({
  caseId,
  enabled = true,
}: UseResultsStatusOptions): ResultsStatusInfo {
  const query = useQuery({
    queryKey: queryKeys.run.list(caseId),
    queryFn: () => getInvestigationRuns(caseId),
    enabled: Boolean(enabled && caseId),
    retry: false,
    staleTime: 0,
  })

  return useMemo(() => {
    if (!query.data) return INITIAL_STATUS
    const run = selectLatestRun(query.data.data)
    if (!run) return INITIAL_STATUS
    const status = formatInvestigationStatus(run.status)
    const failedPhases =
      run.phases
        ?.filter((phase) => phase.status === 'failed')
        .map((phase) => phase.phase_name) ?? []
    return {
      statusLabel: status.label,
      isUnknown: !status.isKnown,
      failedPhases,
    }
  }, [query.data])
}
