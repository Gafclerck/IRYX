import { ScrollText } from 'lucide-react'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
} from '../../../components/feedback/StateView'
import {
  AUDIT_EMPTY_DESCRIPTION,
  AUDIT_EMPTY_TITLE,
  AUDIT_ERROR_FALLBACK,
  AUDIT_FILTER_EMPTY_DESCRIPTION,
  AUDIT_FILTER_EMPTY_TITLE,
  AUDIT_FORBIDDEN_DESCRIPTION,
  AUDIT_FORBIDDEN_TITLE,
} from '../constants'

export function AuditLoadingState() {
  return (
    <LoadingSkeleton
      rows={6}
      label="Chargement du journal d'audit immuable..."
      data-testid="audit-loading-state"
    />
  )
}

export function AuditEmptyState() {
  return (
    <EmptyState
      title={AUDIT_EMPTY_TITLE}
      description={AUDIT_EMPTY_DESCRIPTION}
      icon={<ScrollText className="h-10 w-10 text-secondary" strokeWidth={1.5} />}
      data-testid="audit-empty-state"
    />
  )
}

export function AuditFilterEmptyState({ onReset }: { readonly onReset: () => void }) {
  return (
    <EmptyState
      title={AUDIT_FILTER_EMPTY_TITLE}
      description={AUDIT_FILTER_EMPTY_DESCRIPTION}
      actionLabel="Réinitialiser les filtres"
      onAction={onReset}
      icon={<ScrollText className="h-10 w-10 text-secondary" strokeWidth={1.5} />}
      data-testid="audit-filter-empty-state"
    />
  )
}

export function AuditErrorState({
  message,
  onRetry,
}: {
  readonly message: string | null
  readonly onRetry: () => void
}) {
  return (
    <ErrorState
      title="Erreur lors du chargement de la piste d'audit"
      message={message ?? AUDIT_ERROR_FALLBACK}
      onRetry={onRetry}
      retryLabel="Réessayer"
      data-testid="audit-error-state"
    />
  )
}

export function AuditForbiddenState() {
  return (
    <ForbiddenState
      title={AUDIT_FORBIDDEN_TITLE}
      message={AUDIT_FORBIDDEN_DESCRIPTION}
      data-testid="audit-forbidden-state"
    />
  )
}
