import { Link } from 'react-router-dom'
import { ArrowLeft, Database, LoaderCircle } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  NetworkCutoffState,
} from '../../../components/feedback/StateView'

export interface PlanLoadingSkeletonProps {
  readonly label?: string
}

/** État de chargement initial du plan et du dossier. */
export function PlanLoadingSkeleton({ label = 'Chargement du plan' }: PlanLoadingSkeletonProps) {
  return <LoadingSkeleton data-testid="plan-page-loading" label={label} rows={3} />
}

export interface PlanPlanningStateProps {
  readonly isFetching?: boolean
}

/** État d'attente : le Planner IA élabore encore la stratégie (scrutation active). */
export function PlanPlanningState({ isFetching = false }: PlanPlanningStateProps) {
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-lg border border-agent/40 bg-surface p-10 text-center"
      role="status"
      aria-live="polite"
      data-testid="plan-planning-state"
    >
      <LoaderCircle className="h-8 w-8 animate-spin text-agent" strokeWidth={1.5} aria-hidden="true" />
      <p className="text-small font-semibold uppercase tracking-wider text-primary">
        Planification en cours
      </p>
      <p className="text-body text-secondary">Élaboration du plan par le Planner en cours...</p>
      {isFetching && <span className="sr-only">Scrutation en cours</span>}
    </div>
  )
}

export interface PlanEmptyStateProps {
  readonly caseId: string
}

/** État vide : aucun outil forensique applicable aux preuves disponibles. */
export function PlanEmptyState({ caseId }: PlanEmptyStateProps) {
  return (
    <EmptyState
      data-testid="plan-empty-state"
      icon={<Database className="h-10 w-10 text-secondary" strokeWidth={1.5} />}
      title="Aucun outil applicable"
      description="Aucun outil forensique applicable aux preuves disponibles."
      action={
        <Button asChild variant="outline" size="md">
          <Link
            to={`/cases/${caseId}/evidence`}
            data-testid="plan-empty-back-to-evidence"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Retour aux preuves</span>
          </Link>
        </Button>
      }
    />
  )
}

export interface PlanErrorStateProps {
  readonly message: string | null
  readonly onRetry: () => void
}

/** État d'erreur de l'agent Planner ou du service, avec action de reprise. */
export function PlanErrorState({ message, onRetry }: PlanErrorStateProps) {
  return (
    <div data-testid="plan-error-state" className="space-y-3">
      <ErrorState
        title="Échec de l’agent Planner"
        message={message || "Le Planner n'a pas pu proposer de plan d'investigation."}
        onRetry={onRetry}
        retryTestId="plan-retry-button"
        retryLabel="Réessayer"
        retryAriaLabel="Réessayer la planification"
      />
    </div>
  )
}

export interface PlanNetworkCutoffStateProps {
  readonly onRetryConnection: () => void
}

/** DP-05 : coupure réseau prolongée, scrutation arrêtée. */
export function PlanNetworkCutoffState({ onRetryConnection }: PlanNetworkCutoffStateProps) {
  return (
    <NetworkCutoffState
      data-testid="plan-network-cutoff-state"
      retryTestId="plan-retry-connection-button"
      message="La scrutation a été arrêtée. Reprenez la consultation quand la connexion est rétablie."
      onRetryConnection={onRetryConnection}
    />
  )
}

/** État d'accès refusé (403) sur la route du plan. */
export function PlanForbiddenState() {
  return (
    <ForbiddenState
      data-testid="plan-forbidden-state"
      message="Vous n'avez pas accès à ce dossier ni au plan d'investigation associé."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/cases" data-testid="plan-forbidden-back-to-cases">
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Retour aux dossiers</span>
          </Link>
        </Button>
      }
    />
  )
}
