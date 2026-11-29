import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import { getCases, CasesError } from '../../../api/cases'
import type { CaseListResponse, GetCasesParams } from '../../../api/cases-types'
import { DEFAULT_PAGE_SIZE } from '../../../api/cases-types'

export interface UseCasesOptions extends GetCasesParams {
  readonly enabled?: boolean
  readonly retry?: boolean | number | ((failureCount: number, error: CasesError) => boolean)
}

export function useCases(options: UseCasesOptions = {}) {
  const orgId = options.orgId?.trim() || null
  const page = options.page && options.page > 0 ? options.page : 1
  const limit = options.limit ?? DEFAULT_PAGE_SIZE
  const search = options.search?.trim() || ''
  const status = options.status ?? 'all'
  const sort = options.sort ?? 'updated_desc'
  const enabled = options.enabled !== false
  const retry = options.retry !== undefined ? options.retry : false

  return useQuery<CaseListResponse, CasesError>({
    queryKey: queryKeys.cases.list({ orgId, page, limit, search, status, sort }),
    queryFn: () => getCases({ orgId, page, limit, search, status, sort }),
    placeholderData: keepPreviousData,
    enabled,
    retry,
  })
}
