import { Link } from 'react-router-dom'
import { ArrowLeft, LoaderCircle } from 'lucide-react'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  NetworkCutoffState,
} from '../../../components/feedback/StateView'
import { Button } from '../../../components/ui/Button'
import {
  REPORT_EMPTY_MESSAGE,
  REPORT_ERROR_FALLBACK_MESSAGE,
  REPORT_FORBIDDEN_MESSAGE,
  REPORT_GENERATING_MESSAGE,
  REPORT_NETWORK_CUTOFF_MESSAGE,
  REPORT_RETRY_CONNECTION_LABEL,
  REPORT_RETRY_LABEL,
  REPORT_UNKNOWN_DISABLED_NOTE,
} from '../constants'

export function ReportLoadingState() {
  return (
    <LoadingSkeleton
      rows={4}
      label="Chargement des rapports scellés"
      data-testid="report-loading"
    />
  )
}

export function ReportEmptyState({ caseId }: { readonly caseId?: string }) {
  return (
    <EmptyState
      title="Aucun rapport scellé"
      description={REPORT_EMPTY_MESSAGE}
      data-testid="report-empty-state"
      action={
        caseId ? (
          <Button asChild variant="outline" size="sm">
            <Link to={`/cases/${caseId}/review`} data-testid="report-empty-go-review">
              Accéder à la revue H2/H3
            </Link>
          </Button>
        ) : undefined
      }
    />
  )
}

export function ReportGeneratingState({ isFetching }: { readonly isFetching?: boolean }) {
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-lg border border-subtle bg-surface p-10 text-center"
      role="status"
      aria-live="polite"
      data-testid="report-generating-state"
    >
      <LoaderCircle
        className="h-8 w-8 animate-spin text-agent"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <p className="font-display text-h3 text-primary">Génération du rapport</p>
      <p className="text-body text-secondary">{REPORT_GENERATING_MESSAGE}</p>
      {isFetching && <span className="sr-only">Scrutation en cours</span>}
    </div>
  )
}

export interface ReportFailureStateProps {
  readonly message: string | null
  readonly onRetry: () => void
}

export function ReportErrorState({ message, onRetry }: ReportFailureStateProps) {
  return (
    <ErrorState
      title="Erreur de consultation des rapports"
      message={message || REPORT_ERROR_FALLBACK_MESSAGE}
      messageTestId="report-error-message"
      retryLabel={REPORT_RETRY_LABEL}
      onRetry={onRetry}
      retryTestId="report-retry"
      data-testid="report-error-state"
    />
  )
}

export function ReportForbiddenState() {
  return (
    <ForbiddenState
      title="Accès refusé"
      message={REPORT_FORBIDDEN_MESSAGE}
      data-testid="report-forbidden-state"
      action={
        <Button asChild variant="secondary" size="sm">
          <Link to="/cases" data-testid="report-forbidden-back">
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Retour aux dossiers</span>
          </Link>
        </Button>
      }
    />
  )
}

export function ReportNetworkCutoffState({ onRetry }: { readonly onRetry: () => void }) {
  return (
    <NetworkCutoffState
      message={REPORT_NETWORK_CUTOFF_MESSAGE}
      retryLabel={REPORT_RETRY_CONNECTION_LABEL}
      onRetryConnection={onRetry}
      retryTestId="report-retry-connection"
      data-testid="report-network-cutoff"
    />
  )
}

export function ReportUnknownState({ statusLabel }: { readonly statusLabel: string }) {
  return (
    <div
      className="space-y-1 rounded-lg border border-warning/60 bg-surface p-4"
      role="status"
      data-testid="report-unknown-state"
    >
      <p className="text-body font-semibold text-primary" data-testid="report-unknown-label">
        {statusLabel}
      </p>
      <p className="text-small text-secondary">{REPORT_UNKNOWN_DISABLED_NOTE}</p>
    </div>
  )
}
