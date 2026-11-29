import { createContext, useContext } from 'react'
import type { OrganizationItem, OrganizationsError } from '../../api/organizations'

export interface OrganizationContextValue {
  readonly organizations: readonly OrganizationItem[]
  readonly activeOrganization: OrganizationItem | null
  readonly activeOrgId: string | null
  readonly activeOrgRole: string | null
  readonly setActiveOrgId: (orgId: string) => void
  readonly isLoading: boolean
  readonly isError: boolean
  readonly isForbidden: boolean
  readonly error: OrganizationsError | null
  readonly refetch: () => void
}

export const OrganizationContext = createContext<OrganizationContextValue | null>(null)

export function useActiveOrganization(): OrganizationContextValue {
  const ctx = useContext(OrganizationContext)
  if (!ctx) {
    return {
      organizations: [],
      activeOrganization: null,
      activeOrgId: null,
      activeOrgRole: null,
      setActiveOrgId: () => {},
      isLoading: false,
      isError: false,
      isForbidden: false,
      error: null,
      refetch: () => {},
    }
  }
  return ctx
}
