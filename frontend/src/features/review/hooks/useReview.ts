import { useCallback, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DP05_MAX_CONSECUTIVE_NETWORK_ERRORS } from '../../../api/polling'
import { queryKeys } from '../../../app/queryKeys'
import { getInvestigationRuns } from '../../plan/services/planService'
import {
  arbitrateGateH2,
  arbitrateGateH3,
  getAnonymizedPreview,
  getFindings,
  reviewFinding,
  ReviewApiError,
} from '../services/reviewService'
import type {
  AnonymizedPreviewOut,
  FindingOut,
  H2DecisionRequest,
  H2DecisionResponse,
  H3DecisionRequest,
  H3DecisionResponse,
  InvestigationRunOut,
  ReviewFindingInput,
  ReviewViewState,
} from '../types'

export interface UseReviewOptions {
  readonly caseId: string
  readonly enabled?: boolean
}

export interface UseReviewReturn {
  readonly state: ReviewViewState
  readonly findings: readonly FindingOut[]
  readonly runId: string | null
  readonly errorMessage: string | null
  readonly isFetching: boolean
  readonly isNetworkCutoff: boolean
  readonly pendingFindingId: string | null
  readonly isSubmittingH2: boolean
  readonly h2Decision: H2DecisionResponse | null
  readonly h2Error: string | null
  readonly anonymizedPreview: AnonymizedPreviewOut | null
  readonly isPreviewLoading: boolean
  readonly previewError: string | null
  readonly isPreviewForbidden: boolean
  readonly isSubmittingH3: boolean
  readonly h3Decision: H3DecisionResponse | null
  readonly h3Error: string | null
  readonly submitFindingReview: (input: ReviewFindingInput) => Promise<FindingOut>
  readonly submitGateH2: (payload: H2DecisionRequest) => Promise<H2DecisionResponse>
  readonly submitGateH3: (payload: H3DecisionRequest) => Promise<H3DecisionResponse>
  readonly refetchPreview: () => void
  readonly refetch: () => void
  readonly retryConnection: () => void
}

function selectLatestRun(runs: readonly InvestigationRunOut[]): InvestigationRunOut | null {
  return (
    [...runs].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0] ?? null
  )
}

function derivePersistedH2Decision(run: InvestigationRunOut | null): H2DecisionResponse | null {
  if (!run) return null
  const phase = String(run.current_phase)
  if (phase === 'gate_h3' || phase === 'waiting_h3' || phase === 'reporting') {
    return {
      run_id: run.id,
      case_id: run.case_id,
      status: run.status,
      current_phase: run.current_phase,
      decision: 'proceed',
      message: 'Porte H2 validée.',
      phases: run.phases,
    }
  }
  if (phase === 'gate_h2' && run.status === 'completed') {
    return {
      run_id: run.id,
      case_id: run.case_id,
      status: run.status,
      current_phase: run.current_phase,
      decision: 'reject',
      message: 'Session clôturée à la porte H2.',
      phases: run.phases,
    }
  }
  return null
}

function derivePersistedH3Decision(run: InvestigationRunOut | null): H3DecisionResponse | null {
  if (!run) return null
  const phase = String(run.current_phase)
  if (phase === 'reporting' && (run.status === 'running' || run.status === 'completed')) {
    return {
      run_id: run.id,
      case_id: run.case_id,
      status: run.status,
      current_phase: run.current_phase,
      decision: 'approve',
      message: 'Décision H3 enregistrée.',
      phases: run.phases,
    }
  }
  return null
}

/**
 * Hook TanStack Query pour la revue H2 active et la porte de confidentialité H3 (Story 14.2).
 */
export function useReview({ caseId, enabled = true }: UseReviewOptions): UseReviewReturn {
  const queryClient = useQueryClient()
  const isQueryEnabled = Boolean(caseId && enabled)
  const [consecutiveTransportErrors, setConsecutiveTransportErrors] = useState(0)
  const [pendingFindingId, setPendingFindingId] = useState<string | null>(null)
  const [h2Decision, setH2Decision] = useState<H2DecisionResponse | null>(null)
  const [h3Decision, setH3Decision] = useState<H3DecisionResponse | null>(null)

  const findingsQuery = useQuery({
    queryKey: queryKeys.review.findings(caseId, { limit: 100, offset: 0 }),
    queryFn: async () => {
      try {
        const result = await getFindings(caseId)
        setConsecutiveTransportErrors(0)
        return result.data
      } catch (err) {
        if (err instanceof ReviewApiError && err.status === 0) {
          setConsecutiveTransportErrors((c) => c + 1)
        }
        throw err
      }
    },
    enabled: isQueryEnabled,
    retry: false,
    staleTime: 0,
  })

  const runsQuery = useQuery({
    queryKey: queryKeys.run.list(caseId),
    queryFn: async () => {
      const response = await getInvestigationRuns(caseId)
      queryClient.setQueryData(queryKeys.run.latest(caseId), selectLatestRun(response.data))
      return response
    },
    enabled: isQueryEnabled && findingsQuery.isSuccess,
    retry: false,
    staleTime: 0,
  })

  const latestRun = useMemo(
    () => (runsQuery.data ? selectLatestRun(runsQuery.data.data) : null),
    [runsQuery.data],
  )
  const runId = latestRun?.id ?? null
  const persistedH2Decision = useMemo(() => derivePersistedH2Decision(latestRun), [latestRun])
  const persistedH3Decision = useMemo(() => derivePersistedH3Decision(latestRun), [latestRun])

  const findings = useMemo(() => findingsQuery.data?.items ?? [], [findingsQuery.data])
  const hasValidatedFinding = useMemo(
    () => findings.some((f) => f.status === 'validated'),
    [findings],
  )

  const previewQuery = useQuery({
    queryKey: queryKeys.review.anonymizedPreview(caseId, runId ?? ''),
    queryFn: () => getAnonymizedPreview(caseId, runId!),
    enabled: Boolean(isQueryEnabled && runId && hasValidatedFinding),
    retry: false,
    staleTime: 0,
  })

  const findingMutation = useMutation({
    mutationFn: async (input: ReviewFindingInput) => {
      setPendingFindingId(input.findingId)
      try {
        return await reviewFinding(caseId, input.findingId, {
          action: input.action,
          severity: input.severity ?? null,
          confidence: input.confidence ?? null,
        })
      } finally {
        setPendingFindingId(null)
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.review.byCase(caseId) })
    },
  })

  const h2Mutation = useMutation({
    mutationFn: async (payload: H2DecisionRequest) => {
      if (!runId) {
        throw new ReviewApiError(
          "Aucune session d'investigation active pour clôturer la porte H2.",
          400,
        )
      }
      return arbitrateGateH2(caseId, runId, payload)
    },
    onSuccess: async (res) => {
      setH2Decision(res)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.review.byCase(caseId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.run.byCase(caseId) }),
      ])
    },
  })

  const h3Mutation = useMutation({
    mutationFn: async (payload: H3DecisionRequest) => {
      if (!runId) {
        throw new ReviewApiError(
          "Aucune session d'investigation active pour arbitrer la porte H3.",
          400,
        )
      }
      return arbitrateGateH3(caseId, runId, payload)
    },
    onSuccess: async (res) => {
      setH3Decision(res)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.run.byCase(caseId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.report.byCase(caseId) }),
      ])
    },
  })

  const { mutateAsync: mutateFindingAsync } = findingMutation
  const { mutateAsync: mutateH2Async } = h2Mutation
  const { mutateAsync: mutateH3Async } = h3Mutation
  const { refetch: refetchFindings } = findingsQuery
  const { refetch: refetchPreviewQuery } = previewQuery

  const submitFindingReview = useCallback(
    (input: ReviewFindingInput) => mutateFindingAsync(input),
    [mutateFindingAsync],
  )

  const submitGateH2 = useCallback(
    (payload: H2DecisionRequest) => mutateH2Async(payload),
    [mutateH2Async],
  )

  const submitGateH3 = useCallback(
    (payload: H3DecisionRequest) => mutateH3Async(payload),
    [mutateH3Async],
  )

  const refetch = useCallback(() => {
    setConsecutiveTransportErrors(0)
    void refetchFindings()
  }, [refetchFindings])

  const refetchPreview = useCallback(() => {
    void refetchPreviewQuery()
  }, [refetchPreviewQuery])

  const retryConnection = useCallback(() => {
    setConsecutiveTransportErrors(0)
    void refetchFindings()
  }, [refetchFindings])

  const apiError = findingsQuery.error as ReviewApiError | null
  const isNetworkCutoff = consecutiveTransportErrors >= DP05_MAX_CONSECUTIVE_NETWORK_ERRORS

  const state: ReviewViewState = useMemo(() => {
    if (!isQueryEnabled || findingsQuery.isPending) return 'loading'
    if (findingsQuery.isError) {
      return apiError?.status === 403 ? 'forbidden' : 'error'
    }
    if (findings.length === 0) return 'empty'
    return 'ready'
  }, [
    apiError?.status,
    findings.length,
    findingsQuery.isError,
    findingsQuery.isPending,
    isQueryEnabled,
  ])

  const previewApiError = previewQuery.error as ReviewApiError | null

  return {
    state,
    findings,
    runId,
    errorMessage: findingsQuery.isError ? (apiError?.detail ?? apiError?.message ?? null) : null,
    isFetching: findingsQuery.isFetching,
    isNetworkCutoff,
    pendingFindingId,
    isSubmittingH2: h2Mutation.isPending,
    h2Decision: h2Decision ?? persistedH2Decision,
    h2Error: h2Mutation.error instanceof Error ? h2Mutation.error.message : null,
    anonymizedPreview: previewQuery.data ?? null,
    isPreviewLoading: previewQuery.isLoading,
    previewError: previewQuery.isError
      ? (previewApiError?.detail ??
        previewApiError?.message ??
        'Erreur lors du chargement de l’aperçu.')
      : null,
    isPreviewForbidden: previewQuery.isError && previewApiError?.status === 403,
    isSubmittingH3: h3Mutation.isPending,
    h3Decision: h3Decision ?? persistedH3Decision,
    h3Error: h3Mutation.error instanceof Error ? h3Mutation.error.message : null,
    submitFindingReview,
    submitGateH2,
    submitGateH3,
    refetchPreview,
    refetch,
    retryConnection,
  }
}
