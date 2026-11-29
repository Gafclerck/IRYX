import { apiClient } from './client'
import { extractApiErrorMessage } from './errors'
import type { components } from './schema'

export type OrganizationItem = components['schemas']['OrganizationResponse']
export type OrganizationListResponse = components['schemas']['OrganizationListResponse']
export type OrganizationMemberItem = components['schemas']['MemberOut']
export type OrganizationMemberListResponse = components['schemas']['MemberListResponse']

export class OrganizationsError extends Error {
  readonly status: number

  constructor(message: string, status: number = 0) {
    super(message)
    this.name = 'OrganizationsError'
    this.status = status
  }
}

/**
 * Charge la liste paginée des organisations de l'utilisateur connecté.
 * Route réelle OpenAPI : GET /api/v1/organizations
 */
export async function getOrganizations(): Promise<OrganizationListResponse> {
  try {
    const { data, response, error } = await apiClient.GET('/api/v1/organizations', {
      params: {
        query: {
          limit: 50,
          offset: 0,
        },
      },
    })

    if (response.status === 401) {
      throw new OrganizationsError("Jeton d'accès expiré ou absent.", 401)
    }
    if (response.status === 403) {
      throw new OrganizationsError(
        "Accès refusé. Vous n'êtes rattaché à aucune organisation accessible.",
        403,
      )
    }
    if (!response.ok || error) {
      const detail = extractApiErrorMessage(error, 'Impossible de charger les organisations.')
      throw new OrganizationsError(detail, response.status)
    }
    if (!data) {
      throw new OrganizationsError('Liste des organisations indisponible.', 500)
    }

    return data
  } catch (err) {
    if (err instanceof OrganizationsError) throw err
    throw new OrganizationsError('Erreur réseau : impossible de récupérer les organisations.', 0)
  }
}

/**
 * Charge la liste paginée des membres d'une organisation pour résoudre le rôle RBAC effectif.
 * Route réelle OpenAPI : GET /api/v1/organizations/{org_id}/members
 */
export async function getOrganizationMembers(
  orgId: string,
): Promise<OrganizationMemberListResponse | null> {
  try {
    const { data, response } = await apiClient.GET('/api/v1/organizations/{org_id}/members', {
      params: {
        path: { org_id: orgId },
        query: {
          limit: 100,
          offset: 0,
        },
      },
    })
    if (!response.ok || !data) return null
    return data
  } catch {
    return null
  }
}
