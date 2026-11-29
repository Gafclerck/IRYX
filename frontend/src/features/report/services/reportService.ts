import { apiClient } from '../../../api/client'
import {
  ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS,
  readRetryAfterSeconds,
} from '../../../api/polling'
import type { ReportFormat, ReportListResponse, ReportOut } from '../types'

/** Erreur API de rapport : conserve code HTTP, détail serveur et en-tête Retry-After. */
export class ReportApiError extends Error {
  readonly status: number
  readonly detail: string | null
  readonly retryAfterSeconds: number | null

  constructor(
    message: string,
    status = 0,
    detail: string | null = null,
    retryAfterSeconds: number | null = null,
  ) {
    super(message)
    this.name = 'ReportApiError'
    this.status = status
    this.detail = detail
    this.retryAfterSeconds = retryAfterSeconds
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

function resolveRetryAfter(response: Response): number {
  return readRetryAfterSeconds(response) ?? ADR0008_POLLING_DEFAULT_INTERVAL_SECONDS
}

function toReportApiError(err: unknown, fallback: string): ReportApiError {
  if (err instanceof ReportApiError) return err
  return new ReportApiError(fallback, 0)
}

export interface GetReportsOptions {
  readonly format?: ReportFormat | null
  readonly limit?: number
  readonly offset?: number
}

/**
 * Liste paginée des rapports scellés d'un dossier.
 * Route contractuelle : GET /api/v1/cases/{case_id}/reports
 */
export async function getReports(
  caseId: string,
  options: GetReportsOptions = {},
): Promise<{ data: ReportListResponse; retryAfterSeconds: number }> {
  try {
    const { data, response, error } = await apiClient.GET('/api/v1/cases/{case_id}/reports', {
      params: {
        path: { case_id: caseId },
        query: {
          format: options.format ?? undefined,
          limit: options.limit ?? 50,
          offset: options.offset ?? 0,
        },
      },
    })

    if (response.status === 403) {
      throw new ReportApiError(
        "Accès refusé. Vous n'avez pas accès aux rapports de ce dossier.",
        403,
        null,
        readRetryAfterSeconds(response),
      )
    }
    if (response.status === 401) {
      throw new ReportApiError(
        'Session expirée lors de la consultation des rapports.',
        401,
        null,
        readRetryAfterSeconds(response),
      )
    }
    if (!response.ok || error || !data) {
      throw new ReportApiError(
        readDetail(error, 'Échec de la consultation des rapports.'),
        response.status,
        null,
        readRetryAfterSeconds(response),
      )
    }

    return { data, retryAfterSeconds: resolveRetryAfter(response) }
  } catch (err) {
    throw toReportApiError(err, 'Serveur injoignable. Veuillez vérifier votre connexion.')
  }
}

export interface DownloadedReportPayload {
  readonly blob: Blob
  readonly sha256Header: string | null
  readonly contentType: string | null
}

/**
 * Téléchargement des octets exacts d'un rapport scellé.
 * Route contractuelle : GET /api/v1/cases/{case_id}/reports/{report_id}/download
 */
export async function downloadReportBytes(
  caseId: string,
  report: Pick<ReportOut, 'id' | 'format'>,
): Promise<DownloadedReportPayload> {
  try {
    const { data, response, error } = await apiClient.GET(
      '/api/v1/cases/{case_id}/reports/{report_id}/download',
      {
        params: {
          path: { case_id: caseId, report_id: report.id },
        },
        parseAs: 'blob',
      },
    )

    if (response.status === 403) {
      throw new ReportApiError(
        "Accès refusé. Vous n'avez pas l'autorisation de télécharger ce rapport.",
        403,
      )
    }
    if (response.status === 401) {
      throw new ReportApiError('Session expirée lors du téléchargement du rapport.', 401)
    }
    if (!response.ok || error || !data) {
      throw new ReportApiError(
        readDetail(error, 'Échec du téléchargement du rapport scellé.'),
        response.status,
      )
    }

    const fallbackMime =
      report.format === 'json' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8'
    const rawBlob = data as unknown as Blob
    const blob =
      rawBlob instanceof Blob
        ? rawBlob.type
          ? rawBlob
          : new Blob([rawBlob], { type: fallbackMime })
        : new Blob([String(data)], { type: fallbackMime })

    return {
      blob,
      sha256Header: response.headers.get('X-Report-SHA256'),
      contentType: response.headers.get('Content-Type'),
    }
  } catch (err) {
    throw toReportApiError(err, 'Serveur injoignable. Veuillez vérifier votre connexion.')
  }
}
