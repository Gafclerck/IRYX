import type { components } from '../../api/schema'

export type AuditEventOut = components['schemas']['AuditEventOut']
export type AuditEventListResponse = components['schemas']['AuditEventListResponse']

export type AuditViewState = 'loading' | 'empty' | 'error' | 'forbidden' | 'ready'

export interface AuditFilters {
  readonly search: string
  readonly action: string
}

export const EMPTY_AUDIT_FILTERS: AuditFilters = {
  search: '',
  action: '',
}
