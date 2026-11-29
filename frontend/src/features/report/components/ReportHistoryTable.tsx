import { CheckCircle2, Clock, Download, Eye, FileCheck2 } from 'lucide-react'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { formatReportStatus } from '../constants'
import type { ReportOut } from '../types'

export interface ReportHistoryTableProps {
  readonly reports: readonly ReportOut[]
  readonly selectedReportId: string | null
  readonly isDownloading: boolean
  readonly onSelectReport: (reportId: string) => void
  readonly onDownloadReport: (report: ReportOut) => void
}

function ReportStatusBadge({ status }: { readonly status: string }) {
  const { label, isKnown } = formatReportStatus(status)
  if (!isKnown) {
    return <Badge variant="warning">{label}</Badge>
  }
  if (status === 'validated' || status === 'exported') {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3 text-success" strokeWidth={1.5} aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    )
  }
  return (
    <Badge variant="primary">
      <Clock className="h-3 w-3 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  )
}

/**
 * Tableau d'historique des versions de rapports scellés (Story 14.3).
 */
export function ReportHistoryTable({
  reports,
  selectedReportId,
  isDownloading,
  onSelectReport,
  onDownloadReport,
}: ReportHistoryTableProps) {
  return (
    <section aria-labelledby="report-history-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="report-history-heading"
          className="flex items-center gap-2 font-display text-h2 text-primary"
        >
          <FileCheck2 className="h-5 w-5 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
          <span>Historique des versions scellées</span>
        </h2>
        <Badge variant="outline" data-testid="report-history-count">
          {reports.length} version{reports.length > 1 ? 's' : ''}
        </Badge>
      </div>

      <div className="overflow-x-auto rounded-lg border border-subtle bg-surface">
        <table className="w-full border-collapse text-left" data-testid="report-history-table">
          <thead>
            <tr className="border-b border-subtle bg-raised text-small font-semibold uppercase tracking-wider text-secondary">
              <th className="px-4 py-3">Version</th>
              <th className="px-4 py-3">Format</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Date UTC</th>
              <th className="px-4 py-3">Empreinte SHA-256</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle text-body">
            {reports.map((report) => {
              const isSelected = report.id === selectedReportId
              const statusInfo = formatReportStatus(report.status)
              const canDownload = statusInfo.isKnown && report.status !== 'draft' && !isDownloading

              return (
                <tr
                  key={report.id}
                  className={
                    isSelected
                      ? 'bg-raised transition-colors duration-fast'
                      : 'transition-colors duration-fast hover:bg-raised'
                  }
                  data-testid={`report-history-row-${report.id}`}
                >
                  <td className="px-4 py-3 font-mono text-mono font-semibold text-primary">
                    v{report.version}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="font-mono uppercase">
                      {report.format}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <ReportStatusBadge status={report.status} />
                  </td>
                  <td className="px-4 py-3">
                    <UtcTimestamp value={report.created_at} showSeconds />
                  </td>
                  <td className="px-4 py-3">
                    <Sha256Hash
                      hash={report.sha256}
                      copyLabel={`Copier l'empreinte SHA-256 de la version ${report.version}`}
                      data-testid={`report-history-hash-${report.id}`}
                      copyButtonTestId={`report-history-copy-${report.id}`}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant={isSelected ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => onSelectReport(report.id)}
                        aria-pressed={isSelected}
                        data-testid={`report-select-version-${report.id}`}
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{isSelected ? 'Affiché' : 'Prévisualiser'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!canDownload}
                        onClick={() => onDownloadReport(report)}
                        data-testid={`report-row-download-${report.id}`}
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>Télécharger</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
