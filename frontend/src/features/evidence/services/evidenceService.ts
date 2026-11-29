import { apiClient } from '../../../api/client'
import type { components } from '../../../api/schema'
import type {
  EvidenceListResponse,
  EvidenceIngestionStatusResponse,
  EvidenceDetail,
} from '../types'
import { ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS } from '../constants'

export type LaunchInvestigationResponse = components['schemas']['InvestigationRunOut']

/**
 * Erreur spécifique liée à l'inventaire et au suivi des preuves.
 */
export class EvidenceApiError extends Error {
  readonly status: number

  constructor(message: string, status: number = 0) {
    super(message)
    this.name = 'EvidenceApiError'
    this.status = status
  }
}

/**
 * Récupère l'inventaire des preuves d'un dossier.
 * Route cible : GET /api/v1/cases/{case_id}/evidences
 * Contrat : openapi.json
 */
export async function getEvidences(
  caseId: string,
  params: { limit?: number; offset?: number } = {},
): Promise<EvidenceListResponse> {
  const limit = params.limit ?? 50
  const offset = params.offset ?? 0

  const { data, response, error } = await apiClient.GET('/api/v1/cases/{case_id}/evidences', {
    params: {
      path: { case_id: caseId },
      query: { limit, offset } as never,
    },
  })

  if (response.status === 403) {
    throw new EvidenceApiError(
      "Accès refusé. Vous n'avez pas accès aux preuves de ce dossier.",
      403,
    )
  }

  if (!response.ok || error) {
    const detail =
      (error as { detail?: string })?.detail || 'Échec de la récupération des preuves du dossier.'
    throw new EvidenceApiError(detail, response.status)
  }

  if (!data) {
    const status = (response as unknown as { status?: number })?.status || 500
    throw new EvidenceApiError('Données de preuves indisponibles.', status)
  }

  return data as EvidenceListResponse
}

/**
 * Interroge l'état d'ingestion d'une preuve spécifique avec extraction du Retry-After (ADR-0008).
 * Route cible : GET /api/v1/cases/{case_id}/evidences/{evidence_id}/ingestion-status
 * Contrat : openapi.json
 */
export async function getEvidenceIngestionStatus(
  caseId: string,
  evidenceId: string,
): Promise<{ data: EvidenceIngestionStatusResponse; retryAfterSeconds: number }> {
  const { data, response, error } = await apiClient.GET(
    '/api/v1/cases/{case_id}/evidences/{evidence_id}/ingestion-status',
    {
      params: {
        path: { case_id: caseId, evidence_id: evidenceId },
      },
    },
  )

  if (response.status === 403) {
    throw new EvidenceApiError("Accès refusé lors de la vérification d'ingestion.", 403)
  }

  if (response.status === 401) {
    throw new EvidenceApiError('Session expirée lors de la vérification.', 401)
  }

  if (!response.ok || error) {
    const detail =
      (error as { detail?: string })?.detail || "Échec de l'interrogation du statut d'ingestion."
    throw new EvidenceApiError(detail, response.status)
  }

  if (!data) {
    const status = (response as unknown as { status?: number })?.status || 500
    throw new EvidenceApiError("Statut d'ingestion introuvable.", status)
  }

  // Lecture de l'en-tête standard Retry-After conformément à ADR-0008
  const retryAfterHeader = (response as unknown as Response).headers?.get('Retry-After')
  let retryAfterSeconds = ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS
  if (retryAfterHeader) {
    const parsed = parseInt(retryAfterHeader, 10)
    if (!isNaN(parsed) && parsed > 0) {
      retryAfterSeconds = parsed
    }
  }

  return {
    data: data as EvidenceIngestionStatusResponse,
    retryAfterSeconds,
  }
}

/**
 * Récupère les métadonnées détaillées d'une preuve pour le panneau d'inspection latérale (Story F3.3).
 * Route cible : GET /api/v1/cases/{case_id}/evidences/{evidence_id}
 * Contrat : openapi.json
 */
export async function getEvidenceDetail(
  caseId: string,
  evidenceId: string,
): Promise<EvidenceDetail> {
  const { data, response, error } = await apiClient.GET(
    '/api/v1/cases/{case_id}/evidences/{evidence_id}',
    {
      params: {
        path: { case_id: caseId, evidence_id: evidenceId },
      },
    },
  )

  if (response.status === 403) {
    throw new EvidenceApiError(
      "Accès refusé. Vous n'avez pas accès aux détails de cette preuve.",
      403,
    )
  }

  if (response.status === 404) {
    throw new EvidenceApiError('Preuve introuvable ou inexistante dans ce dossier.', 404)
  }

  if (response.status === 401) {
    throw new EvidenceApiError('Session expirée lors de la consultation de la preuve.', 401)
  }

  if (!response.ok || error) {
    const detail =
      (error as { detail?: string })?.detail || 'Échec de la récupération des détails de la preuve.'
    throw new EvidenceApiError(detail, response.status)
  }

  if (!data) {
    const status = (response as unknown as { status?: number })?.status || 500
    throw new EvidenceApiError('Données de la preuve indisponibles.', status)
  }

  return data as EvidenceDetail
}

/**
 * Déclenche une nouvelle session d'investigation IA sur le dossier (Story 13.1).
 * Route cible : POST /api/v1/cases/{case_id}/investigations
 * Contrat : openapi.json (create_investigation_api_v1_cases__case_id__investigations_post)
 */
export async function launchInvestigation(caseId: string): Promise<LaunchInvestigationResponse> {
  const { data, response, error } = await apiClient.POST('/api/v1/cases/{case_id}/investigations', {
    params: {
      path: { case_id: caseId },
    },
  })

  if (response.status === 401) {
    throw new EvidenceApiError("Session expirée lors du lancement de l'analyse.", 401)
  }

  if (response.status === 403) {
    throw new EvidenceApiError(
      "Accès refusé. Vous n'avez pas l'autorisation de lancer une analyse sur ce dossier.",
      403,
    )
  }

  if (!response.ok || error || !data) {
    const detail =
      (error as { detail?: string })?.detail ||
      "Échec du lancement de l'analyse forensique. Veuillez réessayer."
    throw new EvidenceApiError(detail, response.status || 500)
  }

  return data
}
