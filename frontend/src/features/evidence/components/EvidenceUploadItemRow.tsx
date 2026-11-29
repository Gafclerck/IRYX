import { FileText, Loader2, CheckCircle2, AlertTriangle, XCircle, RotateCw, X } from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { cn } from '../../../lib/cn'
import type { EvidenceUploadItem } from '../types'
import { formatFileSize } from '../utils/fileValidation'

export interface EvidenceUploadItemRowProps {
  readonly item: EvidenceUploadItem
  readonly onCancel: (id: string) => void
  readonly onRetry: (id: string) => void
}

/**
 * Ligne individuelle de suivi de téléversement d'une preuve (Story 13.1 / F3.1).
 */
export function EvidenceUploadItemRow({ item, onCancel, onRetry }: EvidenceUploadItemRowProps) {
  const isUploading = item.status === 'uploading'
  const isSuccess = item.status === 'success'
  const isError = item.status === 'error'
  const isAborted = item.status === 'aborted'
  const isPending = item.status === 'pending'

  return (
    <li
      className="flex flex-col space-y-2 rounded-lg border border-subtle bg-surface p-4 transition-colors duration-fast hover:bg-raised"
      data-testid={`evidence-upload-item-${item.id}`}
      aria-label={`Preuve ${item.name}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center space-x-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-subtle bg-raised text-primary-text">
            <FileText className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-body-strong text-primary"
              title={item.name}
              data-testid={`evidence-name-${item.id}`}
            >
              {item.name}
            </p>
            <p className="text-small text-secondary" data-testid={`evidence-size-${item.id}`}>
              {formatFileSize(item.size)}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {isPending && (
            <Badge variant="default" data-testid={`evidence-status-${item.id}`}>
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-secondary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>EN ATTENTE</span>
            </Badge>
          )}

          {isUploading && (
            <div className="flex items-center space-x-2">
              <Badge variant="primary" data-testid={`evidence-status-${item.id}`}>
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-primary-text"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>EN COURS ({item.progress}%)</span>
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onCancel(item.id)}
                aria-label={`Annuler le téléversement de ${item.name}`}
                data-testid={`evidence-cancel-btn-${item.id}`}
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Annuler</span>
              </Button>
            </div>
          )}

          {isSuccess && (
            <div className="flex flex-col items-end">
              <Badge variant="success" data-testid={`evidence-status-${item.id}`}>
                <CheckCircle2
                  className="h-3.5 w-3.5 text-success"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>EN ATTENTE D'INGESTION</span>
              </Badge>
              <span className="mt-0.5 text-small italic text-secondary">
                en attente d'ingestion
              </span>
            </div>
          )}

          {isError && (
            <div className="flex items-center space-x-2">
              <Badge variant="critical" data-testid={`evidence-status-${item.id}`}>
                <AlertTriangle
                  className="h-3.5 w-3.5 text-critical"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>ÉCHEC DE TRANSFERT</span>
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRetry(item.id)}
                aria-label={`Réessayer le téléversement de ${item.name}`}
                data-testid={`evidence-retry-btn-${item.id}`}
              >
                <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Réessayer</span>
              </Button>
            </div>
          )}

          {isAborted && (
            <div className="flex items-center space-x-2">
              <Badge variant="default" data-testid={`evidence-status-${item.id}`}>
                <XCircle
                  className="h-3.5 w-3.5 text-secondary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>ANNULÉ</span>
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRetry(item.id)}
                aria-label={`Réessayer le téléversement de ${item.name}`}
                data-testid={`evidence-retry-btn-${item.id}`}
              >
                <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Réessayer</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Barre de progression XHR (D-38) */}
      <div className="space-y-1">
        <div
          role="progressbar"
          aria-valuenow={item.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progression du téléversement de ${item.name}`}
          className="h-2 w-full overflow-hidden rounded-sm bg-raised"
          data-testid={`evidence-progressbar-${item.id}`}
        >
          <div
            className={cn(
              'h-full transition-all duration-base',
              isError ? 'bg-critical' : isSuccess ? 'bg-success' : 'bg-primary-fill',
            )}
            style={{ width: `${item.progress}%` }}
          />
        </div>

        {isError && item.errorMessage && (
          <p
            className="rounded-sm border border-critical bg-canvas p-2 text-small text-primary"
            data-testid={`evidence-error-message-${item.id}`}
          >
            {item.errorMessage}
          </p>
        )}

        {isAborted && item.errorMessage && (
          <p
            className="text-small italic text-secondary"
            data-testid={`evidence-aborted-message-${item.id}`}
          >
            {item.errorMessage}
          </p>
        )}
      </div>
    </li>
  )
}
