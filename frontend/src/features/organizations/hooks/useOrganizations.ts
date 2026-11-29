import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '../../../app/queryKeys'
import {
  getOrganizations,
  OrganizationsError,
  type OrganizationListResponse,
} from '../../../api/organizations'

export interface UseOrganizationsOptions {
  readonly enabled?: boolean
}

export function useOrganizations(options: UseOrganizationsOptions = {}) {
  const enabled = options.enabled !== false

  return useQuery<OrganizationListResponse, OrganizationsError>({
    queryKey: queryKeys.organizations.list(),
    queryFn: getOrganizations,
    enabled,
    retry: false,
  })
}
