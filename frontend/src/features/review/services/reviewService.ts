import { apiClient } from '../../../api/client'
import { ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS } from '../../plan/constants'
import type {
  AnonymizedPreviewOut,
  FindingListResponse,
  FindingOut,
  FindingReview,
  H2DecisionRequest,
  H2DecisionResponse,
  H3DecisionRequest,
  H3DecisionResponse,
} from '../types'

/** Erreur API revue H2 / porte H3 : conserve code HTTP et détail serveur tels quels. */
export class ReviewApiError extends Error {
  readonly status: number
  readonly detail: string | null
  readonly retryAfterSeconds: number | null
  readonly finding: FindingOut | null

  constructor(
    message: string,
    status = 0,
    detail: string | null = null,
    retryAfterSeconds: number | null = null,
    finding: FindingOut | null = null,
  ) {
    super(message)
    this.name = 'ReviewApiError'
    this.status = status
    this.detail = detail
    this.retryAfterSeconds = retryAfterSeconds
    this.finding = finding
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

function readRetryAfter(response: Response): number | null {
  const header = response.headers?.get('Retry-After')
  if (!header) return null
  const seconds = parseInt(header, 10)
  return Number.isNaN(seconds) || seconds <= 0 ? null : seconds
}

function resolveRetryAfter(response: Response): number {
  return readRetryAfter(response) ?? ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS
}

function toReviewApiError(err: unknown, fallback: string): ReviewApiError {
  if (err instanceof ReviewApiError) return err
  return new ReviewApiError(fallback, 0)
}

/**
 * Liste des findings d'un dossier (GET /api/v1/cases/{case_id}/findings).
 */
export async function getFindings(
  caseId: string,
): Promise<{ data: FindingListResponse; retryAfterSeconds: number }> {
  try {
    const { data, response, error } = await apiClient.GET('/api/v1/cases/{case_id}/findings', {
      params: { path: { case_id: caseId }, query: { limit: 100, offset: 0 } },
    })

    if (response.status === 403) {
      throw new ReviewApiError("Accès refusé. Vous n'avez pas accès à cette revue.", 403)
    }
    if (response.status === 401) {
      throw new ReviewApiError('Session expirée lors de la consultation des constats.', 401)
    }
    if (!response.ok || error) {
      throw new ReviewApiError(
        readDetail(error, 'Échec de la récupération des constats.'),
        response.status,
      )
    }
    if (!data) {
      throw new ReviewApiError('Constats indisponibles.', 500)
    }

    return { data, retryAfterSeconds: resolveRetryAfter(response) }
  } catch (err) {
    throw toReviewApiError(err, 'Serveur injoignable. Veuillez vérifier votre connexion.')
  }
}

/**
 * Revue humaine unitaire d'un constat (POST /api/v1/cases/{case_id}/findings/{finding_id}/review).
 */
export async function reviewFinding(
  caseId: string,
  findingId: string,
  payload: FindingReview,
): Promise<FindingOut> {
  try {
    const { data, response, error } = await apiClient.POST(
      '/api/v1/cases/{case_id}/findings/{finding_id}/review',
      {
        params: { path: { case_id: caseId, finding_id: findingId } },
        body: payload,
      },
    )

    if (response.status === 403) {
      throw new ReviewApiError(
        "Accès refusé. Vous n'avez pas les autorisations nécessaires pour arbitrer ce constat.",
        403,
      )
    }
    if (response.status === 401) {
      throw new ReviewApiError("Session expirée lors de l'arbitrage du constat.", 401)
    }
    if (!response.ok || error || !data) {
      throw new ReviewApiError(
        readDetail(error, "La décision n'a pas été enregistrée. Veuillez réessayer."),
        response.status,
      )
    }
    return data
  } catch (err) {
    throw toReviewApiError(err, 'Serveur injoignable. Veuillez vérifier votre connexion.')
  }
}

/**
 * Clôture de la porte humaine H2 (POST /api/v1/cases/{case_id}/investigations/{run_id}/gates/h2).
 */
export async function arbitrateGateH2(
  caseId: string,
  runId: string,
  payload: H2DecisionRequest,
): Promise<H2DecisionResponse> {
  try {
    const { data, response, error } = await apiClient.POST(
      '/api/v1/cases/{case_id}/investigations/{run_id}/gates/h2',
      {
        params: { path: { case_id: caseId, run_id: runId } },
        body: payload,
      },
    )

    if (response.status === 403) {
      throw new ReviewApiError("Accès refusé à l'arbitrage de la porte H2.", 403)
    }
    if (response.status === 401) {
      throw new ReviewApiError('Session expirée lors de la clôture H2.', 401)
    }
    if (!response.ok || error || !data) {
      throw new ReviewApiError(
        readDetail(error, "Échec de l'arbitrage de la porte H2."),
        response.status,
      )
    }
    return data
  } catch (err) {
    throw toReviewApiError(err, 'Serveur injoignable. Veuillez vérifier votre connexion.')
  }
}

/**
 * Aperçu pseudonymisé Presidio avant envoi externe (GET .../anonymized-preview).
 */
export async function getAnonymizedPreview(
  caseId: string,
  runId: string,
): Promise<AnonymizedPreviewOut> {
  try {
    const { data, response, error } = await apiClient.GET(
      '/api/v1/cases/{case_id}/investigations/{run_id}/anonymized-preview',
      {
        params: { path: { case_id: caseId, run_id: runId } },
      },
    )

    if (response.status === 403) {
      throw new ReviewApiError("Accès refusé à l'aperçu anonymisé Presidio.", 403)
    }
    if (response.status === 401) {
      throw new ReviewApiError("Session expirée lors de la consultation de l'aperçu H3.", 401)
    }
    if (!response.ok || error || !data) {
      throw new ReviewApiError(
        readDetail(error, "Échec de la récupération de l'aperçu pseudonymisé."),
        response.status,
      )
    }
    return data
  } catch (err) {
    throw toReviewApiError(err, 'Serveur injoignable. Veuillez vérifier votre connexion.')
  }
}

/**
 * Arbitrage de la porte de confidentialité H3 (POST .../gates/h3).
 */
export async function arbitrateGateH3(
  caseId: string,
  runId: string,
  payload: H3DecisionRequest,
): Promise<H3DecisionResponse> {
  try {
    const { data, response, error } = await apiClient.POST(
      '/api/v1/cases/{case_id}/investigations/{run_id}/gates/h3',
      {
        params: { path: { case_id: caseId, run_id: runId } },
        body: payload,
      },
    )

    if (response.status === 403) {
      throw new ReviewApiError("Accès refusé à l'arbitrage de la porte H3.", 403)
    }
    if (response.status === 401) {
      throw new ReviewApiError('Session expirée lors de la décision H3.', 401)
    }
    if (!response.ok || error || !data) {
      throw new ReviewApiError(
        readDetail(error, "Échec de l'arbitrage de la porte H3."),
        response.status,
      )
    }
    return data
  } catch (err) {
    throw toReviewApiError(err, 'Serveur injoignable. Veuillez vérifier votre connexion.')
  }
}
