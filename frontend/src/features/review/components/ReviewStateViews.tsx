import { Link } from 'react-router-dom'
import { ArrowLeft, LoaderCircle } from 'lucide-react'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  NetworkCutoffState,
} from '../../../components/feedback/StateView'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import {
  REVIEW_EMPTY_DESCRIPTION,
  REVIEW_EMPTY_MESSAGE,
  REVIEW_ERROR_FALLBACK_MESSAGE,
  REVIEW_FORBIDDEN_MESSAGE,
  REVIEW_NETWORK_CUTOFF_MESSAGE,
  REVIEW_RETRY_CONNECTION_LABEL,
  REVIEW_RETRY_LABEL,
  REVIEW_UNKNOWN_DISABLED_NOTE,
} from '../constants'

export function ReviewLoadingState() {
  return <LoadingSkeleton rows={4} label="Chargement des constats" data-testid="review-loading" />
}

export function ReviewEmptyState() {
  return (
    <EmptyState
      title={REVIEW_EMPTY_MESSAGE}
      description={REVIEW_EMPTY_DESCRIPTION}
      data-testid="review-empty-state"
    />
  )
}

export function ReviewForbiddenState() {
  return (
    <ForbiddenState
      title="Accès refusé"
      message={REVIEW_FORBIDDEN_MESSAGE}
      data-testid="review-forbidden-state"
      action={
        <Button asChild variant="secondary" size="sm">
          <Link to="/cases">
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Retour aux dossiers</span>
          </Link>
        </Button>
      }
    />
  )
}

export function ReviewErrorState({
  message,
  onRetry,
  isNetworkCutoff,
}: {
  readonly message: string | null
  readonly onRetry: () => void
  readonly isNetworkCutoff: boolean
}) {
  if (isNetworkCutoff) {
    return (
      <NetworkCutoffState
        message={message || REVIEW_NETWORK_CUTOFF_MESSAGE}
        retryLabel={REVIEW_RETRY_CONNECTION_LABEL}
        onRetryConnection={onRetry}
        retryTestId="review-retry"
        data-testid="review-error-state"
      />
    )
  }

  return (
    <ErrorState
      title="Erreur de chargement de la revue"
      message={message || REVIEW_ERROR_FALLBACK_MESSAGE}
      messageTestId="review-error-message"
      retryLabel={REVIEW_RETRY_LABEL}
      onRetry={onRetry}
      retryTestId="review-retry"
      data-testid="review-error-state"
    />
  )
}

export function ReviewUnknownState({ statusLabel }: { readonly statusLabel: string }) {
  return (
    <div
      className="space-y-1 rounded-lg border border-warning/60 bg-surface p-4"
      role="status"
      data-testid="review-unknown-state"
    >
      <p className="text-body font-semibold text-primary">{statusLabel}</p>
      <p className="text-small text-secondary">{REVIEW_UNKNOWN_DISABLED_NOTE}</p>
    </div>
  )
}

export function ReviewFetchingBadge() {
  return (
    <Badge variant="primary" role="status" data-testid="review-fetching-badge">
      <LoaderCircle className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} aria-hidden="true" />
      <span>SYNCHRONISATION</span>
    </Badge>
  )
}
