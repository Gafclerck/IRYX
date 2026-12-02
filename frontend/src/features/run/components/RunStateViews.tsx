import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CheckCircle2, LoaderCircle } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import {
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  NetworkCutoffState,
} from '../../../components/feedback/StateView'
import type { GatePauseInfo } from '../types'

export interface RunLoadingSkeletonProps {
  readonly label?: string
}

/** État de chargement initial de la console. */
export function RunLoadingSkeleton({
  label = 'Initialisation de la session d’exécution',
}: RunLoadingSkeletonProps) {
  return <LoadingSkeleton data-testid="run-page-loading" label={label} rows={3} />
}

/** Session en attente de prise en charge : la scrutation reste active. */
export function RunWaitingState({ isFetching = false }: { readonly isFetching?: boolean }) {
  return (
    <div
      className="space-y-2 rounded-lg border border-agent/40 bg-surface p-4"
      role="status"
      data-testid="run-waiting-state"
    >
      <div className="flex items-center gap-2 text-body-strong text-agent">
        <LoaderCircle
          className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <span>Initialisation de la session d'exécution</span>
      </div>
      <p className="text-small text-secondary">Les agents sont en attente de prise en charge.</p>
    </div>
  )
}

export interface RunPausedStateProps {
  readonly reason?: string | null
  readonly gatePause?: GatePauseInfo | null
}

/** Session suspendue : précise la cause (porte humaine ou interruption) et l'action attendue. */
export function RunPausedState({ reason, gatePause }: RunPausedStateProps) {
  const displayMessage =
    gatePause?.reason ??
    reason ??
    'Traitement suspendu. Utilisez « Reprendre » pour poursuivre la session.'

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-warning/60 bg-surface p-4 text-body text-primary"
      role="status"
      data-testid="run-paused-state"
    >
      <div className="space-y-1">
        {gatePause && (
          <p className="font-display text-small font-semibold uppercase tracking-wide text-warning">
            Porte humaine {gatePause.gate} requise
          </p>
        )}
        <p>{displayMessage}</p>
      </div>
      {gatePause && (
        <Button asChild variant="primary" size="sm">
          <Link to={gatePause.routePath} data-testid={`run-paused-gate-${gatePause.gate.toLowerCase()}-link`}>
            {gatePause.label}
          </Link>
        </Button>
      )}
    </div>
  )
}

/** Échec d'un agent : les autres agents poursuivent l'exécution. */
export function RunPartialFailureBanner() {
  return (
    <div
      className="flex items-start gap-3 rounded-lg border border-critical bg-surface p-4"
      role="alert"
      data-testid="run-partial-failure-banner"
    >
      <AlertTriangle
        className="mt-0.5 h-5 w-5 shrink-0 text-critical"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <div className="space-y-1">
        <h2 className="text-body-strong uppercase tracking-wide text-primary">Échec partiel</h2>
        <p className="text-small text-secondary">
          Un agent est en échec. Les autres agents poursuivent l’exécution ; le suivi reste actif.
        </p>
      </div>
    </div>
  )
}

export interface RunCompletedStateProps {
  readonly caseId: string
}

/** État terminal nominal : CTA « Voir les résultats » mis en avant (highlight unique). */
export function RunCompletedState({ caseId }: RunCompletedStateProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-highlight bg-surface p-4"
      role="status"
      data-testid="run-completed-state"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2
          className="mt-0.5 h-5 w-5 shrink-0 text-success"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div>
          <h2 className="font-display text-h3 uppercase tracking-wide text-primary">
            Session terminée
          </h2>
          <p className="mt-1 text-small text-secondary">
            L’exécution est achevée. La scrutation est arrêtée.
          </p>
        </div>
      </div>
      <Button asChild variant="primary" size="md">
        <Link to={`/cases/${caseId}/results`} data-testid="run-see-results-link">
          Voir les résultats
        </Link>
      </Button>
    </div>
  )
}

/** Statut `canceled` reçu du serveur. */
export function RunCanceledState() {
  return (
    <div
      className="space-y-1 rounded-lg border border-warning/60 bg-surface p-4"
      role="status"
      data-testid="run-canceled-state"
    >
      <h2 className="text-body-strong uppercase tracking-wide text-primary">Session annulée</h2>
      <p className="text-small text-secondary">Statut reçu du serveur : ANNULÉ.</p>
    </div>
  )
}

export function RunFailedState() {
  return (
    <div
      className="rounded-lg border border-critical bg-surface p-4"
      role="alert"
      data-testid="run-failed-state"
    >
      <h2 className="text-body-strong uppercase tracking-wide text-primary">Session en échec</h2>
      <p className="mt-1 text-small text-secondary">
        La session d’exécution s’est terminée en échec.
      </p>
    </div>
  )
}

export interface RunErrorStateProps {
  readonly message: string | null
  readonly onRetry: () => void
}

/** Erreur de service (5xx) avec action de reprise de la consultation. */
export function RunErrorState({ message, onRetry }: RunErrorStateProps) {
  return (
    <ErrorState
      data-testid="run-error-state"
      title="Erreur de consultation"
      message={message || 'Erreur lors de la consultation de la session.'}
      onRetry={onRetry}
      retryTestId="run-retry-button"
      retryLabel="Réessayer"
    />
  )
}

export interface RunNetworkCutoffStateProps {
  readonly onRetryConnection: () => void
}

/** DP-05 : la scrutation est arrêtée après une coupure prolongée. */
export function RunNetworkCutoffState({ onRetryConnection }: RunNetworkCutoffStateProps) {
  return (
    <NetworkCutoffState
      data-testid="run-network-cutoff-state"
      retryTestId="run-retry-connection-button"
      message="La scrutation a été arrêtée (DP-05). Reprenez dès le rétablissement de la connexion."
      onRetryConnection={onRetryConnection}
    />
  )
}

/** État d'accès refusé (403) sur la console de supervision. */
export function RunForbiddenState() {
  return (
    <ForbiddenState
      data-testid="run-forbidden-state"
      message="Vous n'avez pas accès à ce dossier ni à la console d'exécution associée."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/cases" data-testid="run-forbidden-back-to-cases">
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Retour aux dossiers</span>
          </Link>
        </Button>
      }
    />
  )
}
