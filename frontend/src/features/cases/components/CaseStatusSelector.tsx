import { Loader2 } from 'lucide-react'
import type { CaseStatus } from '../../../api/cases-types'
import {
  VALID_CASE_STATUS_TRANSITIONS,
  CASE_STATUS_LABELS,
  CASE_STATUS_UNDEFINED_LABEL,
} from '../../../api/cases-types'

export interface CaseStatusSelectorProps {
  readonly currentStatus?: CaseStatus | string | null
  readonly onStatusChange: (newStatus: CaseStatus) => void | Promise<void>
  readonly isUpdating?: boolean
  readonly isReadOnly?: boolean
}

export function CaseStatusSelector({
  currentStatus,
  onStatusChange,
  isUpdating = false,
  isReadOnly = false,
}: CaseStatusSelectorProps) {
  if (isReadOnly) {
    return (
      <div className="flex items-center gap-2" data-testid="case-status-selector">
        <span className="text-small font-medium text-secondary">Statut :</span>
        <span
          data-testid="case-status-readonly"
          className="rounded-sm border border-subtle bg-surface px-2.5 py-1 text-small font-semibold text-primary"
        >
          Lecture seule
        </span>
      </div>
    )
  }

  if (!currentStatus || !(currentStatus in VALID_CASE_STATUS_TRANSITIONS)) {
    return (
      <div className="flex items-center gap-2" data-testid="case-status-selector">
        <span className="text-small font-medium text-secondary">Statut :</span>
        <span
          data-testid="case-status-undefined-selector"
          className="rounded-sm border border-subtle bg-surface px-2.5 py-1 text-small text-secondary"
        >
          {CASE_STATUS_UNDEFINED_LABEL}
        </span>
      </div>
    )
  }

  const validCurrentStatus = currentStatus as CaseStatus
  const availableTransitions = VALID_CASE_STATUS_TRANSITIONS[validCurrentStatus] ?? []

  if (availableTransitions.length === 0) {
    return (
      <div className="flex items-center gap-2" data-testid="case-status-selector">
        <label htmlFor="case-status-select" className="sr-only">
          Statut du dossier
        </label>
        <select
          id="case-status-select"
          data-testid="case-status-select"
          aria-label="Modifier le statut du dossier"
          disabled
          value={validCurrentStatus}
          onChange={() => {}}
          className="h-8 cursor-not-allowed rounded-md border border-subtle bg-raised px-2.5 text-small text-secondary opacity-60 focus:outline-none"
        >
          <option value={validCurrentStatus}>
            {CASE_STATUS_LABELS[validCurrentStatus]} (Aucune transition autorisée)
          </option>
        </select>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2" data-testid="case-status-selector">
      <label htmlFor="case-status-select" className="sr-only">
        Modifier le statut du dossier
      </label>
      <div className="relative inline-flex items-center">
        <select
          id="case-status-select"
          data-testid="case-status-select"
          aria-label="Modifier le statut du dossier"
          disabled={isUpdating}
          value={validCurrentStatus}
          onChange={(e) => {
            const nextStatus = e.target.value as CaseStatus
            if (nextStatus && nextStatus !== validCurrentStatus) {
              void onStatusChange(nextStatus)
            }
          }}
          className="h-8 rounded-md border border-control bg-surface px-2.5 text-small text-primary transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value={validCurrentStatus} disabled>
            {CASE_STATUS_LABELS[validCurrentStatus]} (Statut actuel)
          </option>
          {availableTransitions.map((targetStatus) => (
            <option key={targetStatus} value={targetStatus}>
              Passer à : {CASE_STATUS_LABELS[targetStatus]}
            </option>
          ))}
        </select>
      </div>

      {isUpdating && (
        <span
          data-testid="status-sync-indicator"
          className="inline-flex animate-pulse items-center gap-1.5 text-small text-secondary"
          role="status"
          aria-live="polite"
        >
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-primary-text"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>Synchronisation...</span>
        </span>
      )}
    </div>
  )
}
