import type { components } from '../../api/schema'

/** Types strictement dérivés du contrat OpenAPI (docs/contrat/openapi.json). */
export type ObservationRead = components['schemas']['ObservationRead']
export type ObservationListResponse = components['schemas']['ObservationListResponse']
export type InvestigationRunOut = components['schemas']['InvestigationRunOut']
export type TimelineEventOut = components['schemas']['TimelineEventOut']
export type TimelineListResponse = components['schemas']['TimelineListResponse']
export type TimelineCorrelationsResponse = components['schemas']['TimelineCorrelationsResponse']
export type CorrelationGroupOut = components['schemas']['CorrelationGroupOut']
export type TimelineFindingRef = components['schemas']['TimelineFindingRef']
export type ToolExecutionRead = components['schemas']['ToolExecutionRead']
export type ToolExecutionListResponse = components['schemas']['ToolExecutionListResponse']
export type FindingOut = components['schemas']['FindingOut']
export type FindingListResponse = components['schemas']['FindingListResponse']

export type ResultsTabId = 'timeline' | 'correlations' | 'hypotheses'

export interface TimelineFilters {
  readonly sourceId: string
  readonly startDate: string
  readonly endDate: string
}

export const EMPTY_TIMELINE_FILTERS: TimelineFilters = {
  sourceId: '',
  startDate: '',
  endDate: '',
}

export type TimelineViewState = 'loading' | 'success' | 'empty' | 'error' | 'forbidden'

export interface TimelineEntry {
  readonly id: string
  /** Horodatage contractuel utilisé pour le tri UTC (jamais le fuseau local). */
  readonly sortKey: string
  readonly timestampLabel: string
  readonly summaryLabel: string
  readonly sourceLabel: string
  readonly fileNameLabel: string
  readonly eventIdLabel: string
  readonly lineLabel: string
  readonly toolName: string
  readonly evidenceId: string | null
  readonly isCorrelated: boolean
  readonly correlationMarker: string | null
  readonly findings: readonly TimelineFindingRef[]
}

export interface ResultsStatusInfo {
  readonly statusLabel: string | null
  readonly isUnknown: boolean
  readonly failedPhases: readonly string[]
}
