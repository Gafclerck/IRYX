import type { components } from '../../api/schema'

export type FindingOut = components['schemas']['FindingOut']
export type FindingListResponse = components['schemas']['FindingListResponse']
export type FindingStatus = components['schemas']['FindingStatus']
export type FindingSeverity = components['schemas']['FindingSeverity']
export type FindingConfidence = components['schemas']['FindingConfidence']
export type FindingType = components['schemas']['FindingType']
export type FindingReview = components['schemas']['FindingReview']

export type H2Decision = components['schemas']['H2Decision']
export type H2DecisionRequest = components['schemas']['H2DecisionRequest']
export type H2DecisionResponse = components['schemas']['H2DecisionResponse']

export type AnonymizedPreviewOut = components['schemas']['AnonymizedPreviewOut']
export type H3Decision = components['schemas']['H3Decision']
export type H3DecisionRequest = components['schemas']['H3DecisionRequest']
export type H3DecisionResponse = components['schemas']['H3DecisionResponse']

export type InvestigationRunOut = components['schemas']['InvestigationRunOut']

export type ReviewViewState = 'loading' | 'ready' | 'empty' | 'error' | 'forbidden'

export interface ReviewCounts {
  readonly validated: number
  readonly rejected: number
  readonly pending: number
}

export interface ReviewFindingInput {
  readonly findingId: string
  readonly action: 'validate' | 'reject'
  readonly severity?: FindingSeverity | null
  readonly confidence?: FindingConfidence | null
  readonly rejectionReason?: string
}
