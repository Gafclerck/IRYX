import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import {
  launchInvestigation,
  EvidenceApiError,
  type LaunchInvestigationResponse,
} from '../services/evidenceService'

export interface UseLaunchInvestigationOptions {
  readonly caseId: string
  readonly onSuccess?: (run: LaunchInvestigationResponse) => void
}

export interface UseLaunchInvestigationReturn {
  readonly launch: () => Promise<LaunchInvestigationResponse>
  readonly isLaunching: boolean
  readonly isError: boolean
  readonly error: EvidenceApiError | Error | null
  readonly reset: () => void
}

/**
 * Mutation TanStack Query de lancement réel d'une session d'investigation (Story 13.1).
 * Invalide le cache du Plan (`queryKeys.plan.byCase`) après création de la session.
 */
export function useLaunchInvestigation({
  caseId,
  onSuccess,
}: UseLaunchInvestigationOptions): UseLaunchInvestigationReturn {
  const queryClient = useQueryClient()

  const mutation = useMutation<LaunchInvestigationResponse, EvidenceApiError | Error, void>({
    mutationFn: () => launchInvestigation(caseId),
    onSuccess: (run) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.plan.byCase(caseId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.run.byCase(caseId) })
      onSuccess?.(run)
    },
  })

  return {
    launch: () => mutation.mutateAsync(),
    isLaunching: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error,
    reset: mutation.reset,
  }
}
