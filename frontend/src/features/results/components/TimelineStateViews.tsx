import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
} from '../../../components/feedback/StateView'
import { Button } from '../../../components/ui/Button'
import { EMPTY_TIMELINE_DETAIL, EMPTY_TIMELINE_MESSAGE } from '../constants'

export interface TimelineLoadingSkeletonProps {
  readonly label?: string
}

/** État de chargement : squelettes linéaires pendant la transition de bloc. */
export function TimelineLoadingSkeleton({
  label = 'Chargement de la chronologie',
}: TimelineLoadingSkeletonProps) {
  return <LoadingSkeleton rows={4} label={label} data-testid="timeline-loading" />
}

export interface TimelineEmptyStateProps {
  readonly onResetFilters: () => void
}

/** État vide : aucun événement pour les critères transmis au serveur. */
export function TimelineEmptyState({ onResetFilters }: TimelineEmptyStateProps) {
  return (
    <EmptyState
      title={EMPTY_TIMELINE_MESSAGE}
      description={EMPTY_TIMELINE_DETAIL}
      data-testid="timeline-empty-state"
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onResetFilters}
          data-testid="timeline-empty-reset"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>Réinitialiser les filtres</span>
        </Button>
      }
    />
  )
}

export interface TimelineErrorStateProps {
  readonly message: string | null
  readonly onRetry: () => void
}

/** État d'erreur : réactualisation explicite de la tranche courante. */
export function TimelineErrorState({ message, onRetry }: TimelineErrorStateProps) {
  return (
    <ErrorState
      title="Erreur de chargement de la chronologie"
      message={message ?? 'Impossible de charger la chronologie.'}
      onRetry={onRetry}
      retryTestId="timeline-retry-button"
      data-testid="timeline-error-state"
    />
  )
}

/** Accès refusé (403) : la liste est masquée et aucune donnée n'est exposée. */
export function TimelineForbiddenState() {
  return (
    <ForbiddenState
      title="Accès refusé"
      message="Vous n'avez pas accès à la chronologie de ce dossier."
      data-testid="timeline-forbidden-state"
      action={
        <Button asChild variant="secondary" size="sm">
          <Link to="/cases" data-testid="timeline-forbidden-back">
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Retour aux dossiers</span>
          </Link>
        </Button>
      }
    />
  )
}

export interface TimelinePartialBannerProps {
  readonly failedPhases: readonly string[]
}

/** Bandeau de résultats partiels, déclenché uniquement par une phase failed du contrat. */
export function TimelinePartialBanner({ failedPhases }: TimelinePartialBannerProps) {
  if (failedPhases.length === 0) return null

  return (
    <div
      className="flex items-start gap-3 rounded-lg border border-warning/60 bg-surface p-4"
      role="alert"
      data-testid="timeline-partial-banner"
    >
      <AlertTriangle
        className="mt-0.5 h-5 w-5 shrink-0 text-warning"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <p className="text-body text-primary" data-testid="timeline-partial-message">
        RÉSULTATS PARTIELS : la phase « {failedPhases.join(', ')} » a échoué. Certaines observations
        peuvent manquer.
      </p>
    </div>
  )
}

export interface TimelineUnknownStateProps {
  readonly statusLabel: string
}

/** Statut non répertorié : code brut conservé, sans blocage de la consultation. */
export function TimelineUnknownState({ statusLabel }: TimelineUnknownStateProps) {
  return (
    <div
      className="rounded-lg border border-subtle bg-surface p-3 text-body text-primary"
      role="status"
      data-testid="timeline-unknown-state"
    >
      {statusLabel} — la chronologie reste consultable.
    </div>
  )
}
