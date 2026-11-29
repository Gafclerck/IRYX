import { CheckCircle2, Download } from 'lucide-react'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { ErrorState } from '../../../components/feedback/StateView'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card, CardContent } from '../../../components/ui/Card'
import {
  REPORT_DOWNLOAD_DISABLED_NOTE,
  REPORT_DOWNLOAD_ERROR_MESSAGE,
  REPORT_DOWNLOAD_IN_PROGRESS_LABEL,
  REPORT_DOWNLOAD_LABEL,
  REPORT_DOWNLOAD_READY_NOTE,
  REPORT_FINGERPRINT_LABEL,
} from '../constants'
import type { ReportOut } from '../types'

export interface ReportDownloadPanelProps {
  readonly document: ReportOut | null
  readonly isReady: boolean
  readonly isDownloading: boolean
  readonly errorMessage: string | null
  readonly lastVerifiedSha256: string | null
  readonly onDownload: (document: ReportOut) => void
  readonly onRetry: (document: ReportOut) => void
}

/**
 * Téléchargement direct et vérification SHA-256 du rapport scellé (Story 14.3, DP-03).
 */
export function ReportDownloadPanel({
  document,
  isReady,
  isDownloading,
  errorMessage,
  lastVerifiedSha256,
  onDownload,
  onRetry,
}: ReportDownloadPanelProps) {
  const fingerprint = document?.sha256
  const canDownload = isReady && Boolean(document) && !isDownloading

  return (
    <Card className="border-subtle bg-surface" data-testid="report-download-panel">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 font-display text-h3 text-primary">
              <Download
                className="h-4 w-4 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>Téléchargement du rapport scellé</span>
            </h2>
            <p
              id="report-download-explanation"
              className="text-small text-secondary"
              data-testid="report-download-explanation"
            >
              {isReady ? REPORT_DOWNLOAD_READY_NOTE : REPORT_DOWNLOAD_DISABLED_NOTE}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => document && onDownload(document)}
            disabled={!canDownload}
            aria-describedby="report-download-explanation"
            data-testid="report-download-button"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{isDownloading ? REPORT_DOWNLOAD_IN_PROGRESS_LABEL : REPORT_DOWNLOAD_LABEL}</span>
          </Button>
        </div>

        {lastVerifiedSha256 && (
          <div
            className="flex flex-wrap items-center gap-2 rounded-md border border-success/60 bg-canvas p-3 text-small text-primary"
            role="status"
            data-testid="report-verified-header-sha256"
          >
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-success"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>En-tête X-Report-SHA256 vérifié :</span>
            <Sha256Hash hash={lastVerifiedSha256} truncate={false} />
          </div>
        )}

        {errorMessage && (
          <ErrorState
            title="Échec du téléchargement"
            message={errorMessage || REPORT_DOWNLOAD_ERROR_MESSAGE}
            messageTestId="report-download-error-message"
            onRetry={() => document && onRetry(document)}
            retryTestId="report-download-retry"
            data-testid="report-download-error"
          />
        )}

        <div
          className="flex flex-wrap items-center justify-between gap-3 border-t border-subtle pt-3"
          data-testid="report-fingerprint-section"
        >
          <div className="space-y-1">
            <p className="text-small font-semibold uppercase tracking-wider text-secondary">
              {REPORT_FINGERPRINT_LABEL}
            </p>
            <Sha256Hash
              hash={fingerprint}
              truncate
              emptyLabel="Aucune empreinte transmise par le serveur."
              data-testid="report-fingerprint-value"
              copyButtonTestId="report-fingerprint-copy"
              showCopyText
            />
          </div>
          {document && (
            <Badge variant="outline" className="font-mono">
              Version {document.version} · {document.format}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
