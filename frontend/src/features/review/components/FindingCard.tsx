import { useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, CircleHelp, XCircle } from 'lucide-react'
import { AgentBadge } from '../../../components/common/AgentBadge'
import { SeverityBadge } from '../../../components/common/SeverityBadge'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Textarea } from '../../../components/ui/Textarea'
import {
  FINDING_CONFIDENCE_LABELS,
  FINDING_SEVERITY_LABELS,
  FINDING_TYPE_LABELS,
  REVIEW_DECISION_ERROR_MESSAGE,
  REVIEW_DECISION_PENDING_LABEL,
  REVIEW_REJECT_LABEL,
  REVIEW_REJECTION_REASON_LABEL,
  REVIEW_REJECTION_REASON_PLACEHOLDER,
  REVIEW_REJECTION_REASON_REQUIRED,
  REVIEW_UNKNOWN_DISABLED_NOTE,
  REVIEW_VALIDATE_LABEL,
  formatFindingStatus,
  isKnownFindingStatus,
} from '../constants'
import { rejectionReasonSchema } from '../schemas/rejectionSchema'
import type { FindingConfidence, FindingOut, FindingSeverity, ReviewFindingInput } from '../types'

export interface FindingCardProps {
  readonly finding: FindingOut
  readonly isReadOnly?: boolean
  readonly isSubmitting?: boolean
  readonly onReview: (input: ReviewFindingInput) => Promise<unknown>
}

function FindingStatusBadge({ status }: { readonly status: string }) {
  const label = formatFindingStatus(status)
  if (status === 'validated') {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3.5 w-3.5 text-success" strokeWidth={1.5} aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    )
  }
  if (status === 'rejected') {
    return (
      <Badge variant="critical">
        <XCircle className="h-3.5 w-3.5 text-critical" strokeWidth={1.5} aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    )
  }
  return (
    <Badge variant="warning">
      <CircleHelp className="h-3.5 w-3.5 text-warning" strokeWidth={1.5} aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  )
}

export function FindingCard({
  finding,
  isReadOnly = false,
  isSubmitting = false,
  onReview,
}: FindingCardProps) {
  const [rejectOpen, setRejectOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [severityOverride, setSeverityOverride] = useState<FindingSeverity>(finding.severity)
  const [confidenceOverride, setConfidenceOverride] = useState<FindingConfidence>(
    finding.confidence,
  )

  const statusLabel = formatFindingStatus(finding.status)
  const known = isKnownFindingStatus(finding.status)
  const typeLabel = FINDING_TYPE_LABELS[finding.finding_type] ?? finding.finding_type
  const confidenceLabel = FINDING_CONFIDENCE_LABELS[finding.confidence] ?? finding.confidence

  const observationRefs = useMemo(() => finding.observation_refs ?? [], [finding.observation_refs])
  const actionsDisabled = isReadOnly || !known || isSubmitting

  const handleValidate = async () => {
    if (actionsDisabled) return
    setActionError(null)
    setRejectOpen(false)
    try {
      await onReview({
        findingId: finding.id,
        action: 'validate',
        severity: severityOverride !== finding.severity ? severityOverride : null,
        confidence: confidenceOverride !== finding.confidence ? confidenceOverride : null,
      })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : REVIEW_DECISION_ERROR_MESSAGE)
    }
  }

  const onRejectClick = () => {
    setRejectOpen(true)
    setReasonError(null)
    setActionError(null)
  }

  const onRejectConfirm = async () => {
    if (actionsDisabled) return
    const parsed = rejectionReasonSchema.safeParse(reason)
    if (!parsed.success) {
      setReasonError(parsed.error.issues[0]?.message ?? REVIEW_REJECTION_REASON_REQUIRED)
      return
    }
    setReasonError(null)
    setActionError(null)
    try {
      await onReview({
        findingId: finding.id,
        action: 'reject',
        severity: severityOverride !== finding.severity ? severityOverride : null,
        confidence: confidenceOverride !== finding.confidence ? confidenceOverride : null,
        rejectionReason: parsed.data,
      })
      setRejectOpen(false)
      setReason('')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : REVIEW_DECISION_ERROR_MESSAGE)
    }
  }

  return (
    <article
      className="space-y-4 rounded-lg border border-subtle bg-surface p-5"
      data-testid={`finding-card-${finding.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <AgentBadge label="Analyste IA" />
            <SeverityBadge
              severity={finding.severity}
              data-testid={`finding-severity-${finding.id}`}
            />
          </div>
          <h3 className="font-display text-h3 text-primary">{finding.title}</h3>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-small text-secondary">ID {finding.id}</span>
            <UtcTimestamp value={finding.created_at} showSeconds />
          </div>
        </div>
        <div data-testid={`finding-status-${finding.id}`}>
          <FindingStatusBadge status={finding.status} />
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-3 text-small sm:grid-cols-3">
        <div>
          <dt className="font-semibold uppercase tracking-wider text-secondary">Sévérité</dt>
          <dd className="mt-0.5 text-primary">
            {FINDING_SEVERITY_LABELS[finding.severity] ?? finding.severity}{' '}
            <span className="font-mono text-secondary">({finding.severity})</span>
          </dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wider text-secondary">Typologie</dt>
          <dd className="mt-0.5 text-primary">{typeLabel}</dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wider text-secondary">Confiance</dt>
          <dd className="mt-0.5 text-primary">{confidenceLabel}</dd>
        </div>
      </dl>

      <div>
        <p className="text-small font-semibold uppercase tracking-wider text-secondary">
          Références observations
        </p>
        {observationRefs.length > 0 ? (
          <ul className="mt-1 flex flex-wrap gap-2">
            {observationRefs.map((ref: string) => (
              <li
                key={ref}
                className="rounded-sm border border-subtle bg-canvas px-2 py-0.5 font-mono text-mono text-primary"
              >
                {ref}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-small text-secondary">
            Aucune référence d’observation transmise.
          </p>
        )}
      </div>

      {!known && (
        <p className="text-small text-warning" role="status">
          {statusLabel}. {REVIEW_UNKNOWN_DISABLED_NOTE}
        </p>
      )}

      <div className="space-y-3 border-t border-subtle pt-4">
        {/* Ajustements optionnels de sévérité et confiance avant validation/rejet */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-small font-semibold text-secondary">
            <span>Ajuster la sévérité (optionnel)</span>
            <select
              value={severityOverride}
              onChange={(e) => setSeverityOverride(e.target.value as FindingSeverity)}
              disabled={actionsDisabled}
              data-testid={`finding-severity-select-${finding.id}`}
              className="h-9 w-full rounded-md border border-control bg-canvas px-3 text-body text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="low">Faible (low)</option>
              <option value="medium">Moyenne (medium)</option>
              <option value="high">Élevée (high)</option>
              <option value="critical">Critique (critical)</option>
            </select>
          </label>
          <label className="space-y-1 text-small font-semibold text-secondary">
            <span>Ajuster la confiance (optionnel)</span>
            <select
              value={confidenceOverride}
              onChange={(e) => setConfidenceOverride(e.target.value as FindingConfidence)}
              disabled={actionsDisabled}
              data-testid={`finding-confidence-select-${finding.id}`}
              className="h-9 w-full rounded-md border border-control bg-canvas px-3 text-body text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="low">Faible (low)</option>
              <option value="medium">Moyenne (medium)</option>
              <option value="high">Élevée (high)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={actionsDisabled}
            onClick={() => void handleValidate()}
            data-testid={`finding-validate-${finding.id}`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{isSubmitting ? REVIEW_DECISION_PENDING_LABEL : REVIEW_VALIDATE_LABEL}</span>
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            disabled={actionsDisabled}
            onClick={onRejectClick}
            data-testid={`finding-reject-${finding.id}`}
          >
            <XCircle className="h-3.5 w-3.5 text-critical" strokeWidth={1.5} aria-hidden="true" />
            <span>{REVIEW_REJECT_LABEL}</span>
          </Button>
        </div>

        {actionError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-critical bg-canvas p-3 text-small text-primary"
            data-testid={`finding-action-error-${finding.id}`}
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-critical"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>{actionError}</span>
          </div>
        )}

        {rejectOpen && (
          <div
            className="space-y-3 rounded-md border border-subtle bg-canvas p-4"
            data-testid={`finding-reject-form-${finding.id}`}
          >
            <label
              htmlFor={`reject-reason-${finding.id}`}
              className="block text-small font-semibold text-primary"
            >
              {REVIEW_REJECTION_REASON_LABEL}
            </label>
            <Textarea
              id={`reject-reason-${finding.id}`}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                if (reasonError) setReasonError(null)
              }}
              rows={3}
              maxLength={2000}
              placeholder={REVIEW_REJECTION_REASON_PLACEHOLDER}
              data-testid={`finding-reject-reason-${finding.id}`}
            />
            {reasonError && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-small font-semibold text-primary"
                data-testid={`finding-reject-error-${finding.id}`}
              >
                <AlertTriangle
                  className="h-3.5 w-3.5 shrink-0 text-critical"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{reasonError}</span>
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={isSubmitting}
                onClick={() => void onRejectConfirm()}
                data-testid={`finding-reject-confirm-${finding.id}`}
              >
                <span>{isSubmitting ? REVIEW_DECISION_PENDING_LABEL : 'Confirmer le rejet'}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSubmitting}
                onClick={() => setRejectOpen(false)}
              >
                <span>Annuler</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
