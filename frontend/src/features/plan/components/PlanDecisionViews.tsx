import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, Wrench } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { formatInvestigationPhase, formatInvestigationStatus } from '../constants'

export interface PlanValidatedViewProps {
  readonly caseId: string
}

/** État validé (lecture seule) après confirmation et succès de la porte H1. */
export function PlanValidatedView({ caseId }: PlanValidatedViewProps) {
  return (
    <section
      className="space-y-4 rounded-lg border border-success/60 bg-surface p-6"
      data-testid="plan-validated-view"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2
          className="mt-0.5 h-6 w-6 shrink-0 text-success"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-1.5">
          <h2 className="font-display text-h3 uppercase tracking-wide text-primary">Validé</h2>
          <p className="text-body text-secondary">
            La porte H1 est franchie. Le plan est en lecture seule et ne peut plus être modifié.
          </p>
        </div>
      </div>
      <Button asChild variant="primary" size="md">
        <Link to={`/cases/${caseId}/run`} data-testid="plan-see-run-link">
          <Activity className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Voir le suivi</span>
        </Link>
      </Button>
    </section>
  )
}

/** État de replanification après refus : aucune action de validation tant qu'un nouveau plan n'existe pas. */
export function PlanReplanificationView() {
  return (
    <section
      className="flex items-start gap-3 rounded-lg border border-warning/60 bg-surface p-6"
      role="status"
      data-testid="plan-replanification-view"
    >
      <Wrench
        className="mt-0.5 h-6 w-6 shrink-0 text-warning"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <div className="space-y-1.5">
        <h2 className="font-display text-h3 uppercase tracking-wide text-primary">
          REFUSÉ — REPLANIFICATION EN COURS
        </h2>
        <p className="text-body text-secondary">
          Le plan a été refusé et renvoyé au Planner. Aucune validation n'est disponible tant que le
          back-end n'a pas produit un nouveau plan.
        </p>
      </div>
    </section>
  )
}

export interface PlanDecisionErrorViewProps {
  readonly message: string
  readonly onRetry: () => void
}

/** Erreur serveur ou réseau pendant l'arbitrage : le plan reste prêt et la saisie est conservée. */
export function PlanDecisionErrorView({ message, onRetry }: PlanDecisionErrorViewProps) {
  return (
    <section
      className="space-y-3 rounded-lg border border-critical bg-surface p-6"
      role="alert"
      data-testid="plan-decision-error"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-6 w-6 shrink-0 text-critical"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h2 className="font-display text-h3 uppercase tracking-wide text-primary">
            ÉCHEC DE LA TRANSMISSION
          </h2>
          <p className="text-body text-primary" data-testid="plan-decision-error-message">
            {message}
          </p>
          <p className="text-small text-secondary">
            Le plan reste prêt. Aucune validation n'a été enregistrée.
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRetry}
        data-testid="plan-decision-retry"
      >
        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        <span>Réessayer</span>
      </Button>
    </section>
  )
}

export interface PlanConflictViewProps {
  readonly status: string | null
  readonly phase: string | null
  readonly message: string | null
  readonly onRefresh: () => void
}

/** Conflit 409 : l'état réel renvoyé par le serveur est affiché, sans validation locale. */
export function PlanConflictView({ status, phase, message, onRefresh }: PlanConflictViewProps) {
  return (
    <section
      className="space-y-3 rounded-lg border border-warning/60 bg-surface p-6"
      role="alert"
      data-testid="plan-conflict-view"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-6 w-6 shrink-0 text-warning"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-1.5">
          <h2 className="font-display text-h3 uppercase tracking-wide text-primary">
            CONFLIT — ÉTAT RÉEL DU SERVEUR
          </h2>
          <p className="text-body text-primary" data-testid="plan-conflict-status">
            Statut renvoyé : {formatInvestigationStatus(status).label}
          </p>
          {phase && (
            <p className="text-body text-primary" data-testid="plan-conflict-phase">
              Phase renvoyée : {formatInvestigationPhase(phase).label}
            </p>
          )}
          {message && (
            <p className="text-small text-secondary" data-testid="plan-conflict-message">
              {message}
            </p>
          )}
          <p className="text-small text-secondary">
            Aucune validation n'a été enregistrée par le front.
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRefresh}
        data-testid="plan-conflict-refresh"
      >
        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        <span>Actualiser le plan</span>
      </Button>
    </section>
  )
}
