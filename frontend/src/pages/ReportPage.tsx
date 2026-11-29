import { useParams } from 'react-router-dom'
import { FileCheck2, LoaderCircle } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import {
  ReportDownloadPanel,
  ReportEmptyState,
  ReportErrorState,
  ReportForbiddenState,
  ReportGeneratingState,
  ReportHistoryTable,
  ReportLoadingState,
  ReportNetworkCutoffState,
  ReportPreview,
  ReportUnknownState,
} from '../features/report/components'
import { useReport } from '../features/report/hooks/useReport'
import { useReportDownload } from '../features/report/hooks/useReportDownload'
import type { ReportFormatFilter } from '../features/report/types'

export interface ReportPageProps {
  /** Réservé aux tests : raccourcit la cadence de scrutation ADR-0008. */
  readonly pollIntervalMs?: number
}

const FORMAT_FILTERS: readonly { readonly id: ReportFormatFilter; readonly label: string }[] = [
  { id: 'all', label: 'Tous les formats' },
  { id: 'markdown', label: 'Markdown' },
  { id: 'json', label: 'JSON' },
]

/**
 * Historique des rapports scellés, aperçu et téléchargement SHA-256 (Story 14.3).
 * Route : /cases/:caseId/report (dans CaseShellLayout).
 */
export function ReportPage({ pollIntervalMs }: ReportPageProps) {
  const { caseId } = useParams<{ caseId: string }>()
  const shell = useCaseShellContext()
  const safeCaseId = shell?.caseId ?? caseId ?? ''
  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const caseError = shell ? null : standaloneDetail.error

  const report = useReport({
    caseId: safeCaseId,
    enabled: Boolean(safeCaseId),
    pollIntervalMs,
  })
  const downloadState = useReportDownload(safeCaseId)

  const isForbidden = caseError?.status === 403 || report.state === 'forbidden'
  const selected = report.selectedReport
  const isReady = !isForbidden && report.state === 'ready' && Boolean(selected)
  const showPreview = !isForbidden && Boolean(selected?.content)

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-testid="report-page">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <div>
          <span className="inline-block text-small font-semibold uppercase tracking-wider text-secondary">
            Étape 7 — Livrables scellés
          </span>
          <h1 className="flex items-center gap-2 font-display text-h1 text-primary">
            <FileCheck2
              className="h-6 w-6 text-primary-text"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Rapports d’investigation scellés</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {report.statusLabel && (
            <Badge
              variant={report.state === 'ready' ? 'success' : 'outline'}
              data-testid="report-status-badge"
            >
              {report.statusLabel}
            </Badge>
          )}
          {report.isFetching && (
            <Badge variant="primary" role="status" data-testid="report-fetching-badge">
              <LoaderCircle
                className="h-3.5 w-3.5 animate-spin"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>SYNCHRONISATION</span>
            </Badge>
          )}
        </div>
      </div>

      {!isForbidden && (
        <div className="flex flex-wrap items-center gap-2" data-testid="report-format-filters">
          {FORMAT_FILTERS.map((filter) => (
            <Button
              key={filter.id}
              type="button"
              variant={report.formatFilter === filter.id ? 'primary' : 'outline'}
              size="sm"
              onClick={() => report.setFormatFilter(filter.id)}
              data-testid={`report-filter-${filter.id}`}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      )}

      {report.state === 'loading' && <ReportLoadingState />}
      {isForbidden && <ReportForbiddenState />}
      {!isForbidden && report.state === 'empty' && <ReportEmptyState caseId={safeCaseId} />}
      {!isForbidden && report.state === 'generating' && (
        <ReportGeneratingState isFetching={report.isFetching} />
      )}
      {!isForbidden && report.state === 'error' && (
        <ReportErrorState message={report.errorMessage} onRetry={report.refetch} />
      )}
      {!isForbidden && report.state === 'networkCutoff' && (
        <ReportNetworkCutoffState onRetry={report.retryConnection} />
      )}
      {!isForbidden && report.state === 'unknown' && report.statusLabel && (
        <ReportUnknownState statusLabel={report.statusLabel} />
      )}

      {!isForbidden &&
        report.state !== 'loading' &&
        report.state !== 'error' &&
        report.state !== 'networkCutoff' &&
        report.reports.length > 0 && (
          <>
            <ReportDownloadPanel
              document={selected}
              isReady={isReady}
              isDownloading={downloadState.isDownloading}
              errorMessage={downloadState.errorMessage}
              lastVerifiedSha256={downloadState.lastVerifiedSha256}
              onDownload={(doc) => {
                void downloadState.download(doc)
              }}
              onRetry={(doc) => {
                void downloadState.retry(doc)
              }}
            />

            <ReportHistoryTable
              reports={report.reports}
              selectedReportId={selected?.id ?? null}
              isDownloading={downloadState.isDownloading}
              onSelectReport={report.selectReport}
              onDownloadReport={(doc) => {
                void downloadState.download(doc)
              }}
            />

            {showPreview && selected && <ReportPreview document={selected} />}
          </>
        )}
    </div>
  )
}
