import { ErrorState } from '../../../components/feedback'

export interface CasesErrorBannerProps {
  readonly message?: string
  readonly onRetry: () => void
}

export function CasesErrorBanner({
  message = 'Échec du chargement des dossiers.',
  onRetry,
}: CasesErrorBannerProps) {
  return (
    <ErrorState
      title="Erreur de chargement des enquêtes"
      message={message}
      onRetry={onRetry}
      retryTestId="cases-retry-button"
      data-testid="cases-error-banner"
    />
  )
}
