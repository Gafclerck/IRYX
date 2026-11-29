import type { components } from '../../api/schema'

/** Types strictement dérivés du contrat OpenAPI (docs/contrat/openapi.json). */
export type ReportOut = components['schemas']['ReportOut']
export type ReportListResponse = components['schemas']['ReportListResponse']
export type ReportFormat = components['schemas']['ReportFormat']
export type ReportStatus = components['schemas']['ReportStatus']

/** Alias de compatibilité pour les consommateurs du module report. */
export type ReportDocument = ReportOut

export type ReportFormatFilter = 'all' | ReportFormat

export type ReportViewState =
  | 'loading'
  | 'empty'
  | 'generating'
  | 'ready'
  | 'forbidden'
  | 'error'
  | 'networkCutoff'
  | 'unknown'

export interface ReportDownloadResult {
  readonly blob: Blob
  readonly sha256Header: string | null
  readonly contentType: string | null
  readonly filename: string
}
