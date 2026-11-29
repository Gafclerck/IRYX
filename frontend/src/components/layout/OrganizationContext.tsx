import { useMemo, useState, type ReactNode } from 'react'
import { useOrganizations } from '../../features/organizations/hooks/useOrganizations'
import { hasAuthSession } from '../../api/auth-memory'
import { OrganizationContext, type OrganizationContextValue } from './organization-context'

export function OrganizationProvider({ children }: { readonly children: ReactNode }) {
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null)
  const hasToken = hasAuthSession()

  const query = useOrganizations({ enabled: hasToken })

  const value = useMemo<OrganizationContextValue>(() => {
    const organizations = query.data?.items ?? []
    const activeOrganization =
      organizations.find((org) => org.id === selectedOrgId) ?? organizations[0] ?? null
    return {
      organizations,
      activeOrganization,
      activeOrgId: activeOrganization?.id ?? null,
      setActiveOrgId: setSelectedOrgId,
      isLoading: hasToken && query.isLoading,
      isError: query.isError && query.error?.status !== 403,
      isForbidden: query.error?.status === 403,
      error: query.error ?? null,
      refetch: () => {
        void query.refetch()
      },
    }
  }, [hasToken, query, selectedOrgId])

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>
}
