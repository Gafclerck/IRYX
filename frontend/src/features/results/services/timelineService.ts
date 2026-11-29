import { apiClient } from '../../../api/client'
import { TIMELINE_PAGE_SIZE } from '../constants'
import type {
  FindingListResponse,
  TimelineCorrelationsResponse,
  TimelineFilters,
  TimelineListResponse,
  ToolExecutionListResponse,
} from '../types'

/** Erreur de la chronologie et des résultats : le code HTTP est conservé pour piloter l'état 403. */
export class TimelineApiError extends Error {
  readonly status: number

  constructor(message: string, status: number = 0) {
    super(message)
    this.name = 'TimelineApiError'
    this.status = status
  }
}

interface ApiErrorPayload {
  readonly detail?: unknown
  readonly [key: string]: unknown
}

function readDetail(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') return fallback
  const detail = (error as ApiErrorPayload).detail
  return typeof detail === 'string' && detail.trim() ? detail : fallback
}

/**
 * Convertit une saisie `datetime-local` en horodatage ISO UTC sans interpréter
 * le fuseau horaire du navigateur. Aucune valeur par défaut n'est inventée.
 */
export function toUtcQuery(value: string): string | undefined {
  const trimmed = value.trim()
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00Z`
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}Z`
  return undefined
}

export interface TimelineBlockRequest {
  readonly caseId: string
  readonly offset: number
  readonly filters: TimelineFilters
}

/**
 * Récupère un seul bloc de 100 événements de chronologie (DP-01).
 * Route contractuelle : GET /api/v1/cases/{case_id}/timeline (openapi.json).
 */
export async function getTimelineBlock({
  caseId,
  offset,
  filters,
}: TimelineBlockRequest): Promise<TimelineListResponse> {
  try {
    const { data, response, error } = await apiClient.GET('/api/v1/cases/{case_id}/timeline', {
      params: {
        path: { case_id: caseId },
        query: {
          limit: TIMELINE_PAGE_SIZE,
          offset,
          evidence_id: filters.sourceId.trim() || undefined,
          start_time: toUtcQuery(filters.startDate),
          end_time: toUtcQuery(filters.endDate),
        },
      },
    })

    if (response.status === 403) {
      throw new TimelineApiError("Accès refusé. Vous n'avez pas accès à cette chronologie.", 403)
    }
    if (response.status === 401) {
      throw new TimelineApiError('Session expirée lors de la consultation de la chronologie.', 401)
    }
    if (!response.ok || error) {
      throw new TimelineApiError(
        readDetail(error, 'Échec de la récupération de la chronologie.'),
        response.status,
      )
    }
    if (!data) {
      throw new TimelineApiError('Chronologie indisponible.', 500)
    }

    const rawItems = data.items ?? data.events ?? []
    // Garde-fou DP-01 : jamais plus d'un bloc de 100 événements ne peut être affiché.
    return {
      ...data,
      items: rawItems.slice(0, TIMELINE_PAGE_SIZE),
      limit: Math.min(data.limit, TIMELINE_PAGE_SIZE),
    }
  } catch (err) {
    if (err instanceof TimelineApiError) throw err
    throw new TimelineApiError('Serveur injoignable. Veuillez vérifier votre connexion.', 0)
  }
}

/**
 * Récupère les groupes de corrélation multi-sources (Story 14.1).
 * Route contractuelle : GET /api/v1/cases/{case_id}/timeline/correlations
 */
export async function getTimelineCorrelations(
  caseId: string,
): Promise<TimelineCorrelationsResponse> {
  try {
    const { data, response, error } = await apiClient.GET(
      '/api/v1/cases/{case_id}/timeline/correlations',
      {
        params: { path: { case_id: caseId } },
      },
    )

    if (response.status === 403) {
      throw new TimelineApiError(
        "Accès refusé. Vous n'avez pas accès aux corrélations de ce dossier.",
        403,
      )
    }
    if (response.status === 401) {
      throw new TimelineApiError('Session expirée lors de la consultation des corrélations.', 401)
    }
    if (!response.ok || error) {
      throw new TimelineApiError(
        readDetail(error, 'Échec de la récupération des corrélations multi-sources.'),
        response.status,
      )
    }
    if (!data) {
      throw new TimelineApiError('Corrélations indisponibles.', 500)
    }
    return data
  } catch (err) {
    if (err instanceof TimelineApiError) throw err
    throw new TimelineApiError('Serveur injoignable. Veuillez vérifier votre connexion.', 0)
  }
}

/**
 * Récupère les exécutions d'outils forensiques d'un dossier (Story 14.1).
 * Route contractuelle : GET /api/v1/cases/{case_id}/tool-executions
 */
export async function getToolExecutions(
  caseId: string,
  params: { readonly limit?: number; readonly offset?: number } = {},
): Promise<ToolExecutionListResponse> {
  try {
    const { data, response, error } = await apiClient.GET(
      '/api/v1/cases/{case_id}/tool-executions',
      {
        params: {
          path: { case_id: caseId },
          query: {
            limit: params.limit ?? 50,
            offset: params.offset ?? 0,
          },
        },
      },
    )

    if (response.status === 403) {
      throw new TimelineApiError(
        "Accès refusé. Vous n'avez pas accès aux exécutions d'outils de ce dossier.",
        403,
      )
    }
    if (response.status === 401) {
      throw new TimelineApiError(
        "Session expirée lors de la consultation des exécutions d'outils.",
        401,
      )
    }
    if (!response.ok || error) {
      throw new TimelineApiError(
        readDetail(error, "Échec de la récupération des exécutions d'outils."),
        response.status,
      )
    }
    if (!data) {
      throw new TimelineApiError("Exécutions d'outils indisponibles.", 500)
    }
    return data
  } catch (err) {
    if (err instanceof TimelineApiError) throw err
    throw new TimelineApiError('Serveur injoignable. Veuillez vérifier votre connexion.', 0)
  }
}

/**
 * Récupère les constats/hypothèses en lecture seule avant la porte H2 (Story 14.1).
 * Route contractuelle : GET /api/v1/cases/{case_id}/findings
 */
export async function getResultsFindings(caseId: string): Promise<FindingListResponse> {
  try {
    const { data, response, error } = await apiClient.GET('/api/v1/cases/{case_id}/findings', {
      params: {
        path: { case_id: caseId },
        query: { limit: 100, offset: 0 },
      },
    })

    if (response.status === 403) {
      throw new TimelineApiError(
        "Accès refusé. Vous n'avez pas accès aux hypothèses de ce dossier.",
        403,
      )
    }
    if (response.status === 401) {
      throw new TimelineApiError('Session expirée lors de la consultation des hypothèses.', 401)
    }
    if (!response.ok || error) {
      throw new TimelineApiError(
        readDetail(error, 'Échec de la récupération des hypothèses.'),
        response.status,
      )
    }
    if (!data) {
      throw new TimelineApiError('Hypothèses indisponibles.', 500)
    }
    return data
  } catch (err) {
    if (err instanceof TimelineApiError) throw err
    throw new TimelineApiError('Serveur injoignable. Veuillez vérifier votre connexion.', 0)
  }
}
