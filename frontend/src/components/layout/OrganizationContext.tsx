import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCurrentUser } from '../../api/auth'
import { getSessionUser, hasAuthSession, setSessionUser } from '../../api/auth-memory'
import { getOrganizationMembers } from '../../api/organizations'
import { queryKeys } from '../../app/queryKeys'
import { useOrganizations } from '../../features/organizations/hooks/useOrganizations'
import { OrganizationContext, type OrganizationContextValue } from './organization-context'

export function OrganizationProvider({ children }: { readonly children: ReactNode }) {
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null)
  const hasToken = hasAuthSession()

  const query = useOrganizations({ enabled: hasToken })

  const meQuery = useQuery({
    queryKey: queryKeys.organizations.me(),
    queryFn: getCurrentUser,
    enabled: hasToken,
    retry: false,
    staleTime: 60_000,
  })

  const organizations = useMemo(() => query.data?.items ?? [], [query.data?.items])
  const activeOrganization = useMemo(
    () => organizations.find((org) => org.id === selectedOrgId) ?? organizations[0] ?? null,
    [organizations, selectedOrgId],
  )
  const activeOrgId = activeOrganization?.id ?? null

  const membersQuery = useQuery({
    queryKey: queryKeys.organizations.members(activeOrgId ?? ''),
    queryFn: () => getOrganizationMembers(activeOrgId!),
    enabled: Boolean(hasToken && activeOrgId),
    retry: false,
    staleTime: 60_000,
  })

  const activeOrgRole = useMemo(() => {
    const me = meQuery.data
    if (activeOrgId && me?.memberships && me.memberships.length > 0) {
      const directMatch = me.memberships.find((m) => m.organization_id === activeOrgId)
      if (directMatch?.role) return directMatch.role
    }

    const members = membersQuery.data?.items ?? []
    if (members.length === 0) return null
    const currentSession = getSessionUser()
    const targetEmail = (me?.email ?? currentSession?.userName ?? '').toLowerCase()
    const match = members.find((m) => {
      if (me?.id && m.user_id === me.id) return true
      if (targetEmail && m.email && m.email.toLowerCase() === targetEmail) return true
      return false
    })
    return match?.role ?? null
  }, [activeOrgId, meQuery.data, membersQuery.data?.items])

  useEffect(() => {
    if (!hasAuthSession()) return
    const current = getSessionUser()
    const nextUserName = meQuery.data?.full_name?.trim() || current?.userName || meQuery.data?.email
    const nextRole = activeOrgRole || current?.role || undefined
    const nextOrgName = activeOrganization?.name || current?.organizationName

    if (!nextUserName && !nextRole && !nextOrgName) return
    if (
      current?.userName === nextUserName &&
      current?.role === nextRole &&
      current?.organizationName === nextOrgName
    ) {
      return
    }
    setSessionUser({
      userName: nextUserName,
      role: nextRole,
      organizationName: nextOrgName,
    })
  }, [activeOrgRole, activeOrganization?.name, meQuery.data?.email, meQuery.data?.full_name])

  const value = useMemo<OrganizationContextValue>(() => {
    return {
      organizations,
      activeOrganization,
      activeOrgId,
      activeOrgRole,
      setActiveOrgId: setSelectedOrgId,
      isLoading: hasToken && query.isLoading,
      isError: query.isError && query.error?.status !== 403,
      isForbidden: query.error?.status === 403,
      error: query.error ?? null,
      refetch: () => {
        void query.refetch()
      },
    }
  }, [activeOrgId, activeOrgRole, activeOrganization, hasToken, organizations, query])

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>
}
