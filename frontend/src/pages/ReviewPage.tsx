import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, UserCheck, XCircle } from 'lucide-react'
import { HumanGateBanner } from '../components/common/HumanGateBanner'
import { Button } from '../components/ui/Button'
import { Card, CardContent } from '../components/ui/Card'
import { toast } from '../components/ui/toast-store'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import { useSessionUser } from '../features/auth/hooks/useSessionUser'
import {
  FindingCard,
  GateH3Section,
  ReviewEmptyState,
  ReviewErrorState,
  ReviewFetchingBadge,
  ReviewForbiddenState,
  ReviewLoadingState,
} from '../features/review/components'
import { useReview } from '../features/review/hooks/useReview'
import {
  REVIEW_REPORT_LINK_BLOCKED_NOTE,
  REVIEW_REPORT_LINK_LABEL,
  isKnownFindingStatus,
} from '../features/review/constants'

/**
 * Arbitrage qualitatif H2 actif et porte de confidentialité H3 Presidio (Story 14.2).
 * Route : /cases/:caseId/review (dans CaseShellLayout).
 */
export function ReviewPage() {
  const { caseId } = useParams<{ caseId: string }>()
  const shell = useCaseShellContext()
  const safeCaseId = shell?.caseId ?? caseId ?? ''
  const sessionUser = useSessionUser()
  const roleUpper = sessionUser?.role?.toUpperCase()
  const isReadOnly = Boolean(shell?.isReadOnly) || roleUpper === 'VIEWER'

  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const caseError = shell ? null : standaloneDetail.error
  const review = useReview({ caseId: safeCaseId, enabled: Boolean(safeCaseId) })
  const [h2LocalError, setH2LocalError] = useState<string | null>(null)

  const isForbidden = caseError?.status === 403 || review.state === 'forbidden'
  const findings = review.findings
  const validatedCount = findings.filter((f) => f.status === 'validated').length
  const rejectedCount = findings.filter((f) => f.status === 'rejected').length
  const pendingCount = findings.filter((f) => f.status === 'proposed').length
  const unknownCount = findings.filter((f) => !isKnownFindingStatus(f.status)).length
  const hasValidatedFinding = validatedCount > 0
  const isH2Closed = Boolean(review.h2Decision)
  const canProceedH2 =
    !isReadOnly &&
    !isH2Closed &&
    Boolean(review.runId) &&
    findings.length > 0 &&
    pendingCount === 0 &&
    unknownCount === 0 &&
    !review.isSubmittingH2

  const handleGateH2Decision = async (decision: 'proceed' | 'reject') => {
    setH2LocalError(null)
    try {
      const response = await review.submitGateH2({ decision })
      toast({
        title: decision === 'proceed' ? 'Porte H2 clôturée' : 'Porte H2 rejetée',
        description: response.message,
        variant: decision === 'proceed' ? 'success' : 'warning',
      })
    } catch (err) {
      setH2LocalError(err instanceof Error ? err.message : "Échec de l'arbitrage H2.")
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-testid="review-page">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <div>
          <span className="inline-block text-small font-semibold uppercase tracking-wider text-secondary">
            Étape 6 — Arbitrage humain H2 &amp; Confidentialité H3
          </span>
          <h1 className="flex items-center gap-2 font-display text-h1 text-primary">
            <UserCheck className="h-6 w-6 text-warning" strokeWidth={1.5} aria-hidden="true" />
            <span>Revue des constats</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {review.isFetching && <ReviewFetchingBadge />}
          {hasValidatedFinding ? (
            <Button asChild variant="primary" size="md">
              <Link to={`/cases/${safeCaseId}/report`} data-testid="review-generate-report-link">
                {REVIEW_REPORT_LINK_LABEL}
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled
              title={REVIEW_REPORT_LINK_BLOCKED_NOTE}
              data-testid="review-generate-report-link"
            >
              {REVIEW_REPORT_LINK_LABEL}
            </Button>
          )}
        </div>
      </div>

      {!isForbidden && (
        <HumanGateBanner
          gate="H2"
          title="Arbitrage qualitatif des constats IA"
          description="Validez ou rejetez chaque constat proposé par l’agent Analyste, puis clôturez la porte H2."
          statusLabel={
            review.h2Decision
              ? review.h2Decision.decision === 'proceed'
                ? 'H2 CLÔTURÉE'
                : 'H2 REJETÉE'
              : 'VALIDATION HUMAINE REQUISE'
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={!canProceedH2}
                onClick={() => void handleGateH2Decision('proceed')}
                data-testid="h2-proceed-btn"
              >
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Clôturer H2 et poursuivre</span>
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={isReadOnly || isH2Closed || !review.runId || review.isSubmittingH2}
                onClick={() => void handleGateH2Decision('reject')}
                data-testid="h2-reject-btn"
              >
                <XCircle
                  className="h-3.5 w-3.5 text-critical"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Rejeter H2</span>
              </Button>
            </div>
          }
          data-testid="review-h2-banner"
        />
      )}

      {(h2LocalError || review.h2Error) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-critical bg-canvas p-3 text-small text-primary"
          data-testid="h2-decision-error"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-critical"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>{h2LocalError || review.h2Error}</span>
        </div>
      )}

      {review.h2Decision && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-success/60 bg-surface p-3 text-small text-primary"
          data-testid="h2-decision-feedback"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-success"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>{review.h2Decision.message}</span>
        </div>
      )}

      {!isForbidden && review.state === 'ready' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="review-counters">
          <Card className="border-subtle bg-surface">
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                Validés
              </p>
              <p
                className="mt-1 font-mono text-h2 font-bold text-primary"
                data-testid="review-count-validated"
              >
                {validatedCount}
              </p>
            </CardContent>
          </Card>
          <Card className="border-subtle bg-surface">
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                Rejetés
              </p>
              <p
                className="mt-1 font-mono text-h2 font-bold text-primary"
                data-testid="review-count-rejected"
              >
                {rejectedCount}
              </p>
            </CardContent>
          </Card>
          <Card className="border-subtle bg-surface">
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                À examiner
              </p>
              <p
                className="mt-1 font-mono text-h2 font-bold text-primary"
                data-testid="review-count-pending"
              >
                {pendingCount}
              </p>
            </CardContent>
          </Card>
          <Card className="border-subtle bg-surface">
            <CardContent className="p-4">
              <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                Inconnu
              </p>
              <p
                className="mt-1 font-mono text-h2 font-bold text-primary"
                data-testid="review-count-unknown"
              >
                {unknownCount}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {!hasValidatedFinding && !isForbidden && review.state !== 'loading' && (
        <p className="text-small text-secondary" data-testid="review-report-blocked-note">
          {REVIEW_REPORT_LINK_BLOCKED_NOTE}
        </p>
      )}

      {review.state === 'loading' && <ReviewLoadingState />}
      {isForbidden && <ReviewForbiddenState />}
      {!isForbidden && review.state === 'empty' && <ReviewEmptyState />}
      {!isForbidden && review.state === 'error' && (
        <ReviewErrorState
          message={review.errorMessage}
          onRetry={review.isNetworkCutoff ? review.retryConnection : review.refetch}
          isNetworkCutoff={review.isNetworkCutoff}
        />
      )}
      {!isForbidden && review.state === 'ready' && (
        <div className="space-y-4" data-testid="review-findings-list">
          {findings.map((finding) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              isReadOnly={isReadOnly}
              isSubmitting={review.pendingFindingId === finding.id}
              onReview={review.submitFindingReview}
            />
          ))}
        </div>
      )}

      {!isForbidden && isReadOnly && review.state === 'ready' && (
        <p className="text-small text-secondary" data-testid="review-readonly-note">
          Profil en lecture seule : les actions d’arbitrage H2 et H3 sont désactivées.
        </p>
      )}

      {!isForbidden && review.state === 'ready' && (
        <GateH3Section
          runId={review.runId}
          hasValidatedFinding={hasValidatedFinding}
          isH2Closed={isH2Closed}
          isReadOnly={isReadOnly}
          preview={review.anonymizedPreview}
          isPreviewLoading={review.isPreviewLoading}
          previewError={review.previewError}
          isPreviewForbidden={review.isPreviewForbidden}
          isSubmitting={review.isSubmittingH3}
          decision={review.h3Decision}
          submitError={review.h3Error}
          onRetryPreview={review.refetchPreview}
          onSubmitH3={review.submitGateH3}
        />
      )}
    </div>
  )
}
