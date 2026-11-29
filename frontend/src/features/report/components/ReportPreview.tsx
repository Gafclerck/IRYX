import { FileCheck2, FileText } from 'lucide-react'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import { Badge } from '../../../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card'
import { REPORT_FORMATS_NOTE, REPORT_READ_ONLY_NOTE, formatReportStatus } from '../constants'
import type { ReportOut } from '../types'

export interface ReportPreviewProps {
  readonly document: ReportOut
}

/**
 * Lecteur documentaire du rapport scellé (Story 14.3, DP-03).
 * Le contenu persisté côté serveur est restitué tel quel sans réécriture.
 */
export function ReportPreview({ document }: ReportPreviewProps) {
  const statusInfo = formatReportStatus(document.status)

  return (
    <section className="space-y-3" aria-label="Aperçu du rapport scellé">
      <Card className="border-subtle bg-surface" data-testid="report-preview">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-h2">
              <FileText
                className="h-5 w-5 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>Aperçu du rapport — Version {document.version}</span>
            </CardTitle>
            <div className="flex flex-wrap items-center gap-3 text-small text-secondary">
              <UtcTimestamp value={document.created_at} showSeconds />
              <Sha256Hash
                hash={document.sha256}
                data-testid="report-preview-sha256"
                copyButtonTestId="report-preview-copy-sha256"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono uppercase" data-testid="report-format">
              {document.format}
            </Badge>
            <Badge
              variant={statusInfo.isKnown ? 'success' : 'warning'}
              data-testid="report-preview-status"
            >
              {statusInfo.label}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="max-h-[34rem] overflow-auto rounded-md border border-subtle bg-canvas p-6">
            <pre
              className="whitespace-pre-wrap break-words font-mono text-mono leading-relaxed text-primary"
              data-testid="report-content"
            >
              {document.content}
            </pre>
          </div>

          <div className="space-y-1 text-small text-secondary">
            <p className="flex items-start gap-2" data-testid="report-read-only-note">
              <FileCheck2
                className="mt-0.5 h-4 w-4 shrink-0 text-primary-text"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>{REPORT_READ_ONLY_NOTE}</span>
            </p>
            <p data-testid="report-formats-note">{REPORT_FORMATS_NOTE}</p>
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
