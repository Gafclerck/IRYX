import type { ReactNode } from 'react'
import { AlertTriangle, Ban, RotateCw, WifiOff } from 'lucide-react'
import { IRIX_LOGO_ASSETS } from '../../assets/logos'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'

export interface LoadingSkeletonProps {
  readonly rows?: number
  readonly label?: string
  readonly className?: string
  readonly 'data-testid'?: string
}

export function LoadingSkeleton({
  rows = 4,
  label = 'Chargement en cours...',
  className,
  'data-testid': testId = 'state-loading-skeleton',
}: LoadingSkeletonProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      data-testid={testId}
      className={cn('w-full space-y-3 rounded-lg border border-subtle bg-surface p-5', className)}
    >
      <div className="h-4 w-1/3 animate-pulse rounded-sm bg-raised" />
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="flex h-10 w-full animate-pulse items-center justify-between gap-4 rounded-md border border-subtle bg-canvas px-4"
          >
            <div className="h-3 w-2/5 rounded-sm bg-raised" />
            <div className="h-3 w-1/5 rounded-sm bg-raised" />
            <div className="h-3 w-16 rounded-sm bg-raised" />
          </div>
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  )
}

export interface EmptyStateProps {
  readonly title: string
  readonly description?: string
  readonly actionLabel?: string
  readonly onAction?: () => void
  readonly action?: ReactNode
  readonly icon?: ReactNode
  readonly className?: string
  readonly 'data-testid'?: string
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  action,
  icon,
  className,
  'data-testid': testId = 'state-empty',
}: EmptyStateProps) {
  const symbolAsset = IRIX_LOGO_ASSETS.symbolStorm

  return (
    <div
      data-testid={testId}
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-subtle bg-surface px-6 py-12 text-center',
        className,
      )}
    >
      {icon ? (
        <div className="mb-4 text-secondary" aria-hidden="true">
          {icon}
        </div>
      ) : (
        <img
          src={symbolAsset.src}
          alt=""
          aria-hidden="true"
          className="mb-4 h-12 w-12 object-contain opacity-80"
        />
      )}
      <h3 className="font-display text-h3 text-primary">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-body text-secondary">{description}</p>}
      {action ? (
        <div className="mt-5">{action}</div>
      ) : (
        actionLabel &&
        onAction && (
          <div className="mt-5">
            <Button variant="primary" size="md" onClick={onAction}>
              {actionLabel}
            </Button>
          </div>
        )
      )}
    </div>
  )
}

export interface ErrorStateProps {
  readonly title?: string
  readonly message: string
  readonly messageTestId?: string
  readonly retryLabel?: string
  readonly retryAriaLabel?: string
  readonly onRetry?: () => void
  readonly retryTestId?: string
  readonly className?: string
  readonly 'data-testid'?: string
}

export function ErrorState({
  title = 'Erreur de chargement',
  message,
  messageTestId,
  retryLabel = 'Réessayer',
  retryAriaLabel,
  onRetry,
  retryTestId,
  className,
  'data-testid': testId = 'state-error',
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className={cn(
        'flex flex-col gap-4 rounded-lg border border-critical bg-surface p-5 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-critical"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h3 className="text-body-strong uppercase tracking-wide text-primary">{title}</h3>
          <p className="text-body text-secondary" data-testid={messageTestId}>
            {message}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          aria-label={retryAriaLabel}
          data-testid={retryTestId}
          className="shrink-0"
        >
          <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{retryLabel}</span>
        </Button>
      )}
    </div>
  )
}

export interface ForbiddenStateProps {
  readonly title?: string
  readonly message?: string
  readonly actionLabel?: string
  readonly onAction?: () => void
  readonly action?: ReactNode
  readonly className?: string
  readonly 'data-testid'?: string
}

export function ForbiddenState({
  title = 'Accès refusé',
  message = 'Vous ne disposez pas des autorisations nécessaires pour consulter cette ressource.',
  actionLabel,
  onAction,
  action,
  className,
  'data-testid': testId = 'state-forbidden',
}: ForbiddenStateProps) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className={cn(
        'flex flex-col gap-4 rounded-lg border border-critical bg-surface p-5 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Ban
          className="mt-0.5 h-5 w-5 shrink-0 text-critical"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h3 className="text-body-strong uppercase tracking-wide text-primary">{title}</h3>
          <p className="text-body text-secondary">{message}</p>
        </div>
      </div>
      {action ? (
        <div className="shrink-0">{action}</div>
      ) : (
        actionLabel &&
        onAction && (
          <Button variant="secondary" size="sm" onClick={onAction} className="shrink-0">
            {actionLabel}
          </Button>
        )
      )}
    </div>
  )
}

export interface NetworkCutoffStateProps {
  readonly title?: string
  readonly message?: string
  readonly retryLabel?: string
  readonly onRetryConnection: () => void
  readonly retryTestId?: string
  readonly className?: string
  readonly 'data-testid'?: string
}

export function NetworkCutoffState({
  title = 'Connexion interrompue',
  message = 'La scrutation a été suspendue suite à une rupture prolongée de connectivité avec le serveur.',
  retryLabel = 'Réessayer la connexion',
  onRetryConnection,
  retryTestId,
  className,
  'data-testid': testId = 'state-network-cutoff',
}: NetworkCutoffStateProps) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className={cn(
        'flex flex-col gap-4 rounded-lg border border-warning/60 bg-surface p-5 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <WifiOff
          className="mt-0.5 h-5 w-5 shrink-0 text-warning"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <div className="space-y-1">
          <h3 className="text-body-strong uppercase tracking-wide text-primary">{title}</h3>
          <p className="text-body text-secondary">{message}</p>
        </div>
      </div>
      <Button
        variant="primary"
        size="sm"
        onClick={onRetryConnection}
        data-testid={retryTestId}
        className="shrink-0"
      >
        <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
        <span>{retryLabel}</span>
      </Button>
    </div>
  )
}

export type InterfaceStateKind =
  'loading' | 'empty' | 'error' | 'forbidden' | 'networkCutoff' | 'nominal'

export interface StateViewProps {
  readonly state: InterfaceStateKind
  readonly loadingLabel?: string
  readonly loadingRows?: number
  readonly emptyTitle?: string
  readonly emptyDescription?: string
  readonly emptyAction?: ReactNode
  readonly errorTitle?: string
  readonly errorMessage?: string
  readonly onRetry?: () => void
  readonly forbiddenTitle?: string
  readonly forbiddenMessage?: string
  readonly forbiddenAction?: ReactNode
  readonly onRetryConnection?: () => void
  readonly children?: ReactNode
}

export function StateView({
  state,
  loadingLabel,
  loadingRows,
  emptyTitle = 'Aucune donnée disponible',
  emptyDescription,
  emptyAction,
  errorTitle,
  errorMessage = 'Une erreur est survenue lors du chargement.',
  onRetry,
  forbiddenTitle,
  forbiddenMessage,
  forbiddenAction,
  onRetryConnection,
  children,
}: StateViewProps) {
  if (state === 'loading') {
    return <LoadingSkeleton rows={loadingRows} label={loadingLabel} />
  }
  if (state === 'forbidden') {
    return (
      <ForbiddenState title={forbiddenTitle} message={forbiddenMessage} action={forbiddenAction} />
    )
  }
  if (state === 'networkCutoff') {
    return <NetworkCutoffState onRetryConnection={onRetryConnection ?? onRetry ?? (() => {})} />
  }
  if (state === 'error') {
    return <ErrorState title={errorTitle} message={errorMessage} onRetry={onRetry} />
  }
  if (state === 'empty') {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
  }
  return <>{children}</>
}
