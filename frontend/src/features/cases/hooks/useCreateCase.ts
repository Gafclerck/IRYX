import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { createCase, CaseCreationError } from '../../../api/cases'
import type { CreateCasePayload, CreateCaseResponse } from '../../../api/cases-types'

export interface UseCreateCaseOptions {
  readonly orgId?: string | null
  readonly onSuccess?: (createdCase: CreateCaseResponse) => void
  readonly onError?: (error: CaseCreationError) => void
}

export function useCreateCase(options: UseCreateCaseOptions = {}) {
  const queryClient = useQueryClient()

  return useMutation<CreateCaseResponse, CaseCreationError, CreateCasePayload>({
    mutationFn: (payload) => createCase(payload, options.orgId),
    onSuccess: (createdCase) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.cases.all })
      options.onSuccess?.(createdCase)
    },
    onError: (error) => {
      options.onError?.(error)
    },
  })
}
