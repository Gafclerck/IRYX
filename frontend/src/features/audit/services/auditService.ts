import { apiClient } from '../../../api/client'
import { AUDIT_ERROR_FALLBACK, AUDIT_PAGE_SIZE } from '../constants'
import type { AuditEventListResponse } from '../types'

/** Erreur API de piste d'audit : conserve le statut HTTP (notamment 403 RBAC). */
export class AuditApiError extends Error {
  readonly status: number
  readonly detail: string | null

  constructor(message: string, status = 0, detail: string | null = null) {
    super(message)
    this.name = 'AuditApiError'
    this.status = status
    this.detail = detail
  }
}

interface ApiErrorPayload {
  readonly detail?: unknown
  readonly error_message?: unknown
}

function readDetail(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') return fallback
  const payload = error as ApiErrorPayload
  if (typeof payload.error_message === 'string' && payload.error_message.trim()) {
    return payload.error_message.trim()
  }
  if (typeof payload.detail === 'string' && payload.detail.trim()) {
    return payload.detail.trim()
  }
  return fallback
}

export interface GetAuditTrailOptions {
  readonly limit?: number
  readonly offset?: number
}

/**
 * Récupère un bloc paginé d'événements d'audit immuables pour un dossier.
 * Route contractuelle : GET /api/v1/cases/{case_id}/audit-trail
 */
export async function getAuditTrail(
  caseId: string,
  options: GetAuditTrailOptions = {},
): Promise<AuditEventListResponse> {
  const limit = options.limit ?? AUDIT_PAGE_SIZE
  const offset = options.offset ?? 0

  try {
    const { data, response, error } = await apiClient.GET(
      '/api/v1/cases/{case_id}/audit-trail',
      {
        params: {
          path: { case_id: caseId },
          query: {
            limit,
            offset,
          },
        },
      },
    )

    if (response.status === 403) {
      throw new AuditApiError(
        readDetail(error, "Accès refusé à la piste d'audit du dossier."),
        403,
        readDetail(error, 'Accès refusé'),
      )
    }

    if (!response.ok || !data) {
      const message = readDetail(error, AUDIT_ERROR_FALLBACK)
      throw new AuditApiError(message, response.status, message)
    }

    return data
  } catch (err) {
    if (err instanceof AuditApiError) {
      throw err
    }
    throw new AuditApiError(AUDIT_ERROR_FALLBACK, 0)
  }
}
