import { useCallback, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { CANCEL_UNAVAILABLE_NOTE } from '../constants'
import { RunApiError, cancelInvestigation, resumeInvestigation } from '../services/runService'
import type { InvestigationRunOut } from '../types'

export type RunControlOutcome =
  | { readonly kind: 'idle' }
  | { readonly kind: 'resumed'; readonly message: string }
  | { readonly kind: 'unavailable'; readonly message: string }
  | { readonly kind: 'error'; readonly message: string }

export interface UseRunControlsOptions {
  readonly caseId: string
  readonly runId: string
  readonly onResumed: () => void
}

export interface UseRunControlsReturn {
  readonly outcome: RunControlOutcome
  readonly isSubmitting: boolean
  readonly resume: () => Promise<void>
  readonly confirmCancel: () => Promise<void>
  readonly reset: () => void
}

/**
 * Commandes de la console d'exécution migrées sous TanStack Query `useMutation` (Story 13.3).
 */
export function useRunControls({
  caseId,
  runId,
  onResumed,
}: UseRunControlsOptions): UseRunControlsReturn {
  const queryClient = useQueryClient()
  const [outcome, setOutcome] = useState<RunControlOutcome>({ kind: 'idle' })
  const [isCanceling, setIsCanceling] = useState(false)
  const inFlightRef = useRef(false)

  const {
    mutateAsync: executeResume,
    isPending: isResuming,
    reset: resetResumeMutation,
  } = useMutation<InvestigationRunOut, RunApiError, void>({
    mutationFn: () => resumeInvestigation(caseId, runId),
  })

  const resume = useCallback(async () => {
    if (inFlightRef.current || !caseId || !runId) return
    inFlightRef.current = true
    try {
      await executeResume()
      setOutcome({ kind: 'resumed', message: 'Session reprise.' })
      void queryClient.invalidateQueries({ queryKey: queryKeys.run.byCase(caseId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.cases.detail(caseId) })
      onResumed()
    } catch (err) {
      const failure = err as RunApiError
      setOutcome({ kind: 'error', message: failure.message ?? 'La reprise a été refusée.' })
    } finally {
      inFlightRef.current = false
    }
  }, [caseId, executeResume, onResumed, queryClient, runId])

  const confirmCancel = useCallback(async () => {
    if (inFlightRef.current) return
    inFlightRef.current = true
    setIsCanceling(true)
    try {
      await cancelInvestigation()
    } catch (err) {
      setOutcome({
        kind: 'unavailable',
        message: (err as RunApiError).message || CANCEL_UNAVAILABLE_NOTE,
      })
    } finally {
      inFlightRef.current = false
      setIsCanceling(false)
    }
  }, [])

  const reset = useCallback(() => {
    setOutcome({ kind: 'idle' })
    resetResumeMutation()
  }, [resetResumeMutation])

  return {
    outcome,
    isSubmitting: isResuming || isCanceling,
    resume,
    confirmCancel,
    reset,
  }
}
