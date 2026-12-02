import { useState } from 'react'
import { AlertTriangle, CheckCircle2, EyeOff, FileText, Send } from 'lucide-react'
import { HumanGateBanner } from '../../../components/common/HumanGateBanner'
import { ErrorState, ForbiddenState, LoadingSkeleton } from '../../../components/feedback/StateView'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card'
import { H3_APPROVE_LABEL, H3_CONSENT_CHECKBOX_LABEL, H3_REJECT_LOCAL_LABEL } from '../constants'
import type { AnonymizedPreviewOut, H3DecisionRequest, H3DecisionResponse } from '../types'

export interface GateH3SectionProps {
  readonly runId: string | null
  readonly hasValidatedFinding: boolean
  readonly isH2Closed?: boolean
  readonly isReadOnly: boolean
  readonly preview: AnonymizedPreviewOut | null
  readonly isPreviewLoading: boolean
  readonly previewError: string | null
  readonly isPreviewForbidden: boolean
  readonly isSubmitting: boolean
  readonly decision: H3DecisionResponse | null
  readonly submitError: string | null
  readonly onRetryPreview: () => void
  readonly onSubmitH3: (payload: H3DecisionRequest) => Promise<H3DecisionResponse>
}

/**
 * Porte de confidentialité H3 Presidio (Story 14.2).
 * Exige une case de consentement explicite pour l'envoi vers un LLM externe,
 * tout en permettant le refus vers le gabarit déterministe local dès >= 1 finding validé.
 */
export function GateH3Section({
  runId,
  hasValidatedFinding,
  isH2Closed = true,
  isReadOnly,
  preview,
  isPreviewLoading,
  previewError,
  isPreviewForbidden,
  isSubmitting,
  decision,
  submitError,
  onRetryPreview,
  onSubmitH3,
}: GateH3SectionProps) {
  const [consentChecked, setConsentChecked] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const isH3Decided = Boolean(decision)
  const canActLocal =
    hasValidatedFinding && !isReadOnly && !isH3Decided && Boolean(runId) && !isSubmitting
  const canApproveExternal = canActLocal && consentChecked

  const handleDecision = async (choice: 'approve' | 'reject') => {
    if (choice === 'approve' && !canApproveExternal) return
    if (choice === 'reject' && !canActLocal) return
    setLocalError(null)
    try {
      await onSubmitH3({ decision: choice })
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Échec de l'enregistrement de la décision H3.",
      )
    }
  }

  return (
    <section aria-labelledby="gate-h3-heading" className="space-y-4" data-testid="gate-h3-section">
      <HumanGateBanner
        gate="H3"
        title="Porte de confidentialité & pseudonymisation Presidio"
        description="Vérifiez la synthèse caviardée avant d'autoriser un envoi vers le LLM externe, ou choisissez la génération locale déterministe sans transfert."
        statusLabel={
          decision
            ? decision.decision === 'approve'
              ? 'ENVOI EXTERNE AUTORISÉ'
              : 'GABARIT LOCAL ACTIVÉ'
            : 'VALIDATION HUMAINE REQUISE'
        }
        data-testid="human-gate-banner-h3"
      />

      <Card className="border-subtle bg-surface">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle id="gate-h3-heading" className="flex items-center gap-2 text-h3">
              <EyeOff className="h-4 w-4 text-warning" strokeWidth={1.5} aria-hidden="true" />
              <span>Aperçu pseudonymisé (Presidio)</span>
            </CardTitle>
          </div>
          {preview && (
            <Badge
              variant={preview.has_entities ? 'warning' : 'outline'}
              data-testid="h3-entity-count-badge"
            >
              {preview.entity_count} entité{preview.entity_count > 1 ? 's' : ''} caviardée
              {preview.entity_count > 1 ? 's' : ''}
            </Badge>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {!hasValidatedFinding && (
            <p className="text-body text-secondary" data-testid="h3-blocked-note">
              Validez au moins un constat en porte H2 pour générer l’aperçu pseudonymisé et arbitrer
              la porte H3.
            </p>
          )}
          {hasValidatedFinding && !isH2Closed && (
            <p className="text-small text-warning" data-testid="h3-pending-h2-hint">
              Rappel : clôturez la porte H2 (« Valider la porte H2 ») avant d’exécuter l’arbitrage
              H3 côté serveur.
            </p>
          )}

          {hasValidatedFinding && isPreviewLoading && (
            <LoadingSkeleton
              rows={3}
              label="Chargement de la synthèse pseudonymisée"
              data-testid="h3-preview-loading"
            />
          )}

          {hasValidatedFinding && !isPreviewLoading && isPreviewForbidden && (
            <ForbiddenState
              title="Accès refusé"
              message="Vous n'avez pas accès à l'aperçu anonymisé."
              data-testid="h3-preview-forbidden"
            />
          )}

          {hasValidatedFinding && !isPreviewLoading && !isPreviewForbidden && previewError && (
            <ErrorState
              title="Aperçu pseudonymisé indisponible"
              message={previewError}
              onRetry={onRetryPreview}
              retryTestId="h3-preview-retry"
              data-testid="h3-preview-error"
            />
          )}

          {hasValidatedFinding &&
            !isPreviewLoading &&
            !isPreviewForbidden &&
            !previewError &&
            preview && (
              <div className="space-y-3">
                {preview.anonymized_text ? (
                  <pre
                    className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border border-subtle bg-canvas p-4 font-mono text-mono text-primary"
                    data-testid="h3-anonymized-text"
                  >
                    {preview.anonymized_text}
                  </pre>
                ) : (
                  <p
                    className="rounded-md border border-subtle bg-canvas p-4 text-body text-secondary"
                    data-testid="h3-preview-empty"
                  >
                    Aucun contenu textuel pseudonymisé disponible pour cette session.
                  </p>
                )}
              </div>
            )}

          <div className="space-y-3 border-t border-subtle pt-4">
            <label className="flex cursor-pointer items-start gap-2.5 text-body text-primary">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                disabled={!hasValidatedFinding || isReadOnly || isSubmitting}
                data-testid="h3-consent-checkbox"
                className="mt-1 h-4 w-4 rounded border border-control bg-canvas accent-primary-fill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text"
              />
              <span>{H3_CONSENT_CHECKBOX_LABEL}</span>
            </label>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={!canApproveExternal}
                onClick={() => void handleDecision('approve')}
                data-testid="h3-approve-btn"
              >
                <Send className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{H3_APPROVE_LABEL}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={!canActLocal}
                onClick={() => void handleDecision('reject')}
                data-testid="h3-reject-local-btn"
              >
                <FileText className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{H3_REJECT_LOCAL_LABEL}</span>
              </Button>
            </div>

            {decision && (
              <div
                className="flex items-start gap-2 rounded-md border border-success/60 bg-canvas p-3 text-small text-primary"
                role="status"
                data-testid="h3-decision-feedback"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-success"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{decision.message}</span>
              </div>
            )}

            {(localError || submitError) && (
              <div
                className="flex items-start gap-2 rounded-md border border-critical bg-canvas p-3 text-small text-primary"
                role="alert"
                data-testid="h3-decision-error"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-critical"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{localError || submitError}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
