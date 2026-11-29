import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, FileText, FolderX, X } from 'lucide-react'
import { ErrorState, ForbiddenState, LoadingSkeleton } from '../../../components/feedback/StateView'
import { Button } from '../../../components/ui/Button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../../../components/ui/Sheet'
import {
  SOURCE_CONFIDENTIALITY_NOTE,
  SOURCE_EMPTY_MESSAGE,
  SOURCE_FORBIDDEN_MESSAGE,
  SOURCE_NOT_FOUND_MESSAGE,
  SOURCE_PANEL_TITLE,
  SOURCE_TRUNCATION_MESSAGE,
  SOURCE_UNAVAILABLE_MESSAGE,
} from '../constants'
import { useSourceDetail } from '../hooks/useSourceDetail'
import { downloadObservationSource } from '../services/sourcePanelService'
import type { TimelineEntry } from '../types'
import { buildSourceExcerpt, readSourceProof, readSourceStatus } from '../utils/sourcePanel'

export interface SourceDetailDrawerProps {
  readonly isOpen: boolean
  readonly caseId: string
  readonly entry: TimelineEntry | null
  readonly onClose: () => void
  readonly onRestoreFocus?: () => void
}

/**
 * Tiroir latéral d'inspection de la source d'un événement sur Radix Sheet (Story 14.1, DP-04).
 */
export function SourceDetailDrawer({
  isOpen,
  caseId,
  entry,
  onClose,
  onRestoreFocus,
}: SourceDetailDrawerProps) {
  const [copiedExcerpt, setCopiedExcerpt] = useState(false)
  const [copiedProof, setCopiedProof] = useState(false)
  const [isDownloadingFull, setIsDownloadingFull] = useState(false)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  const observationId = entry?.id
  const { observation, isLoading, isError, error, isForbidden, isNotFound, refetch } =
    useSourceDetail({
      caseId,
      observationId,
      enabled: isOpen && Boolean(observationId),
    })

  useEffect(() => {
    setCopiedExcerpt(false)
    setCopiedProof(false)
    setDownloadError(null)
  }, [observationId])

  if (!isOpen || !entry) return null

  const excerpt = observation ? buildSourceExcerpt(observation) : null
  const proof = observation ? readSourceProof(observation) : null
  const status = observation ? readSourceStatus(observation) : null
  const actionsDisabled = Boolean(status?.isUnknown)

  const handleDownloadFull = async () => {
    if (actionsDisabled || !observation || isDownloadingFull) return
    setIsDownloadingFull(true)
    setDownloadError(null)
    try {
      const blob = await downloadObservationSource(caseId, observation.id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      try {
        link.href = url
        link.download = `${observation.id}.txt`
        link.rel = 'noopener'
        document.body.appendChild(link)
        link.click()
      } finally {
        link.remove()
        URL.revokeObjectURL(url)
      }
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : "Impossible de télécharger l'extrait complet.",
      )
    } finally {
      setIsDownloadingFull(false)
    }
  }

  const copyToClipboard = async (value: string, which: 'excerpt' | 'proof') => {
    if (actionsDisabled || !value || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(value)
      if (which === 'excerpt') setCopiedExcerpt(true)
      else setCopiedProof(true)
    } catch {
      // Presse-papier restreint : aucun journal ne contient le contenu copié.
    }
  }

  return (
    <Sheet
      open={isOpen && Boolean(entry)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetContent
        side="right"
        hideCloseButton
        data-testid="source-detail-drawer"
        className="flex flex-col bg-surface p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          closeButtonRef.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          if (onRestoreFocus) {
            event.preventDefault()
            onRestoreFocus()
          }
        }}
      >
        <SheetHeader className="flex flex-row items-start justify-between gap-3 border-b border-subtle bg-raised px-6 py-4 pr-6">
          <div className="min-w-0 flex-1 space-y-1">
            <SheetTitle
              id="source-drawer-title"
              className="truncate text-h3 text-primary"
              data-testid="source-drawer-title"
            >
              {SOURCE_PANEL_TITLE}
            </SheetTitle>
            <SheetDescription
              className="truncate font-mono text-mono text-secondary"
              data-testid="source-event-id"
            >
              {entry.eventIdLabel}
            </SheetDescription>
          </div>
          <Button
            ref={closeButtonRef}
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            aria-label="Fermer le panneau d’inspection de la source"
            title="Fermer (Échap)"
            data-testid="source-drawer-close"
          >
            <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>Fermer</span>
          </Button>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {isLoading && (
            <LoadingSkeleton
              rows={4}
              label="Chargement des détails de la source"
              data-testid="source-drawer-loading"
            />
          )}

          {!isLoading && isForbidden && (
            <ForbiddenState
              title="Accès refusé"
              message={SOURCE_FORBIDDEN_MESSAGE}
              data-testid="source-drawer-forbidden"
            />
          )}

          {!isLoading && !isForbidden && isNotFound && (
            <div
              className="space-y-3 rounded-lg border border-subtle bg-canvas p-5 text-center"
              data-testid="source-drawer-not-found"
            >
              <FolderX
                className="mx-auto h-8 w-8 text-secondary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p className="text-body text-secondary">{SOURCE_NOT_FOUND_MESSAGE}</p>
            </div>
          )}

          {!isLoading && !isForbidden && !isNotFound && isError && (
            <ErrorState
              title={SOURCE_UNAVAILABLE_MESSAGE}
              message={error?.message ?? SOURCE_UNAVAILABLE_MESSAGE}
              messageTestId="source-error-reason"
              onRetry={() => refetch()}
              retryTestId="source-drawer-retry"
              data-testid="source-drawer-error"
            />
          )}

          {!isLoading &&
            !isForbidden &&
            !isNotFound &&
            !isError &&
            observation &&
            excerpt &&
            proof && (
              <>
                {status?.isUnknown && status.label && (
                  <div
                    className="rounded-lg border border-warning/60 bg-canvas p-3 text-small text-warning"
                    role="status"
                    data-testid="source-unknown-status"
                  >
                    {status.label} — actions dépendantes désactivées.
                  </div>
                )}

                <dl className="space-y-3 rounded-lg border border-subtle bg-canvas p-4 text-small">
                  <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                    <dt className="font-semibold text-secondary">Fichier source</dt>
                    <dd
                      className="break-all font-mono text-mono text-primary"
                      data-testid="source-file-name"
                    >
                      {entry.fileNameLabel}
                    </dd>
                    <dt className="font-semibold text-secondary">Identifiant d’événement</dt>
                    <dd
                      className="break-all font-mono text-mono text-primary"
                      data-testid="source-event-identifier"
                    >
                      {entry.eventIdLabel}
                    </dd>
                    <dt className="font-semibold text-secondary">Ligne / offset interne</dt>
                    <dd
                      className="break-all font-mono text-mono text-primary"
                      data-testid="source-line"
                    >
                      {entry.lineLabel}
                    </dd>
                    <dt className="font-semibold text-secondary">Empreinte de preuve</dt>
                    <dd
                      className="break-all font-mono text-mono text-primary"
                      data-testid="source-proof-fingerprint"
                    >
                      {proof.label}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-small font-semibold uppercase tracking-wider text-secondary">
                      Extrait technique brut
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={actionsDisabled || excerpt.isEmpty}
                        onClick={() => void copyToClipboard(excerpt.previewText, 'excerpt')}
                        title={
                          actionsDisabled
                            ? 'Action désactivée : état inconnu'
                            : 'Copier l’extrait affiché'
                        }
                        data-testid="source-copy-excerpt"
                      >
                        {copiedExcerpt ? (
                          <Check
                            className="h-3.5 w-3.5 text-success"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        )}
                        <span>{copiedExcerpt ? 'Copié' : 'Copier l’extrait affiché'}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={actionsDisabled || !proof.isAvailable}
                        onClick={() => void copyToClipboard(proof.copyValue, 'proof')}
                        title={
                          actionsDisabled
                            ? 'Action désactivée : état inconnu'
                            : 'Copier l’empreinte intégrale'
                        }
                        data-testid="source-copy-proof"
                      >
                        {copiedProof ? (
                          <Check
                            className="h-3.5 w-3.5 text-success"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                        )}
                        <span>{copiedProof ? 'Copié' : 'Copier l’empreinte'}</span>
                      </Button>
                    </div>
                  </div>

                  {excerpt.isEmpty ? (
                    <p
                      className="rounded-md border border-subtle bg-canvas p-4 text-small text-secondary"
                      data-testid="source-empty-message"
                    >
                      {SOURCE_EMPTY_MESSAGE}
                    </p>
                  ) : (
                    <pre
                      role="textbox"
                      aria-readonly="true"
                      className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md border border-subtle bg-canvas p-4 font-mono text-mono text-primary"
                      data-testid="source-raw-excerpt"
                      aria-label="Extrait brut de l’observation"
                    >
                      {excerpt.previewText}
                    </pre>
                  )}

                  {excerpt.isTruncated && (
                    <div
                      className="space-y-2 rounded-md border border-warning/60 bg-canvas p-3 text-small text-primary"
                      role="status"
                      data-testid="source-truncation-banner"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-warning" data-testid="source-truncation-message">
                          {SOURCE_TRUNCATION_MESSAGE}
                        </span>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={actionsDisabled || isDownloadingFull}
                          onClick={() => void handleDownloadFull()}
                          data-testid="source-download-full"
                          title={actionsDisabled ? 'Action désactivée : état inconnu' : undefined}
                        >
                          <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>
                            {isDownloadingFull
                              ? 'Téléchargement...'
                              : "Télécharger l'extrait complet"}
                          </span>
                        </Button>
                      </div>
                      {downloadError && (
                        <p className="text-small text-primary" role="alert">
                          {downloadError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <p
                  className="flex items-start gap-2 rounded-md border border-subtle bg-canvas p-3 text-small text-secondary"
                  data-testid="source-confidentiality-note"
                >
                  <FileText
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-text"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>{SOURCE_CONFIDENTIALITY_NOTE}</span>
                </p>
              </>
            )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
