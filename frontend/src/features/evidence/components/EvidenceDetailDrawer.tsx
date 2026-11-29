import { useEffect, useRef } from 'react'
import {
  X,
  CheckCircle2,
  AlertTriangle,
  FolderX,
  Download,
  Clock,
  Activity,
  FileText,
} from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../../../components/ui/Sheet'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import { ErrorState, LoadingSkeleton } from '../../../components/feedback/StateView'
import type { EvidenceObservationItem } from '../types'
import { formatIngestionStatus } from '../constants'
import { formatFileSize } from '../utils/fileValidation'
import { truncateObservationContent, downloadTextFile } from '../utils/truncation'
import { useEvidenceDetail } from '../hooks/useEvidenceDetail'

export interface EvidenceDetailDrawerProps {
  readonly isOpen: boolean
  readonly caseId: string
  readonly evidenceId?: string
  readonly onClose: () => void
  readonly onForbidden?: () => void
}

/**
 * Panneau latéral d'inspection détaillée d'une preuve numérique sur Radix Sheet (Story 13.1 / F3.3).
 */
export function EvidenceDetailDrawer({
  isOpen,
  caseId,
  evidenceId,
  onClose,
  onForbidden,
}: EvidenceDetailDrawerProps) {
  const { evidence, isLoading, isError, error, isForbidden, isNotFound, refetch } =
    useEvidenceDetail({
      caseId,
      evidenceId,
      enabled: isOpen && Boolean(evidenceId),
    })

  const closingRef = useRef(false)

  useEffect(() => {
    if (isOpen) {
      closingRef.current = false
    }
  }, [isOpen, evidenceId])

  const triggerClose = () => {
    if (closingRef.current) return
    closingRef.current = true
    onClose()
  }

  useEffect(() => {
    if (isForbidden && onForbidden) {
      onForbidden()
    }
  }, [isForbidden, onForbidden])

  // Permet la fermeture cohérente même sur `window` KeyboardEvent (tests & accessibilité).
  useEffect(() => {
    if (!isOpen) return

    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        triggerClose()
      }
    }

    window.addEventListener('keydown', handleWindowKeyDown)
    return () => window.removeEventListener('keydown', handleWindowKeyDown)
  })

  if (!evidenceId) {
    return null
  }

  const handleDownloadObservation = (obs: EvidenceObservationItem, evidenceName: string) => {
    const rawContent =
      obs.raw_text ||
      (obs.normalized_content ? JSON.stringify(obs.normalized_content, null, 2) : '')
    const filename = `observation-${evidenceName}-${obs.id}.txt`
    downloadTextFile(filename, rawContent)
  }

  const observationCount = evidence?.observation_count ?? evidence?.observations?.length ?? 0
  const observations = evidence?.observations || []

  return (
    <Sheet
      open={isOpen && Boolean(evidenceId)}
      onOpenChange={(open) => {
        if (!open) triggerClose()
      }}
    >
      <SheetContent
        side="right"
        hideCloseButton
        data-testid="evidence-detail-drawer"
        className="flex flex-col bg-surface p-0"
      >
        <SheetHeader className="flex flex-row items-center justify-between gap-4 border-b border-subtle bg-raised px-6 py-4 pr-6">
          <div className="min-w-0 flex-1 pr-2">
            <SheetTitle
              id="evidence-drawer-title"
              className="truncate text-h3 text-primary"
              data-testid="evidence-drawer-title"
            >
              {evidence?.original_name || 'Inspection détaillée de la preuve'}
            </SheetTitle>
            <SheetDescription className="mt-0.5 truncate font-mono text-mono text-secondary">
              {evidenceId}
            </SheetDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Fermer le panneau d’inspection"
            title="Fermer le panneau (Échap)"
            data-testid="evidence-drawer-close-btn"
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
          </Button>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {isLoading ? (
            <LoadingSkeleton
              data-testid="evidence-drawer-loading"
              label="Chargement des métadonnées détaillées de la preuve"
              rows={4}
            />
          ) : isNotFound ? (
            <div className="space-y-4 p-8 text-center" data-testid="evidence-drawer-not-found">
              <div className="flex justify-center">
                <FolderX
                  className="h-10 w-10 text-secondary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </div>
              <h3 className="font-display text-h3 text-primary">Preuve introuvable</h3>
              <p className="mx-auto max-w-sm text-small text-secondary">
                Cette preuve numérique est introuvable ou n’existe pas dans ce dossier
                d’investigation.
              </p>
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onClose}
                  data-testid="evidence-drawer-close-not-found-btn"
                >
                  Retour au registre des preuves
                </Button>
              </div>
            </div>
          ) : isError && !isForbidden ? (
            <ErrorState
              data-testid="evidence-drawer-error"
              title="Erreur de chargement des détails de la preuve"
              message={
                error?.message || 'Impossible de récupérer les détails forensiques de la preuve.'
              }
              onRetry={() => refetch()}
              retryTestId="retry-evidence-detail-btn"
            />
          ) : evidence ? (
            <>
              {/* 1. Empreinte SHA-256 intégrale */}
              <section
                aria-labelledby="section-sha256-title"
                className="space-y-2 rounded-lg border border-subtle bg-canvas p-4"
                data-testid="section-sha256"
              >
                <h3
                  id="section-sha256-title"
                  className="text-small font-semibold uppercase tracking-wider text-secondary"
                >
                  Empreinte SHA-256 intégrale
                </h3>
                <div className="rounded-md border border-subtle bg-surface p-3">
                  <Sha256Hash
                    hash={evidence.sha256}
                    truncate={false}
                    emptyLabel="Non disponible"
                    copyLabel="Copier l’empreinte intégrale"
                    data-testid="evidence-drawer-full-sha256"
                    copyButtonTestId="copy-full-sha256-btn"
                    showCopyText
                  />
                </div>
              </section>

              {/* 2. Métadonnées forensiques */}
              <section
                aria-labelledby="section-metadata-title"
                className="space-y-3 rounded-lg border border-subtle bg-canvas p-4"
                data-testid="section-metadata"
              >
                <h3
                  id="section-metadata-title"
                  className="text-small font-semibold uppercase tracking-wider text-secondary"
                >
                  Métadonnées de la preuve
                </h3>
                <dl className="grid grid-cols-1 gap-3 text-small sm:grid-cols-2">
                  <div>
                    <dt className="text-secondary">Nom de fichier d’origine</dt>
                    <dd
                      className="mt-0.5 break-all font-medium text-primary"
                      data-testid="drawer-meta-name"
                    >
                      {evidence.original_name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary">Type binaire détecté</dt>
                    <dd
                      className="mt-0.5 font-mono text-mono text-primary"
                      data-testid="drawer-meta-type"
                    >
                      {evidence.detected_type || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary">Taille du fichier</dt>
                    <dd
                      className="mt-0.5 font-mono text-mono text-primary"
                      data-testid="drawer-meta-size"
                    >
                      {formatFileSize(evidence.file_size)}{' '}
                      <span className="text-secondary">
                        ({evidence.file_size.toLocaleString('fr-FR')} octets)
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary">Date d’ajout (UTC)</dt>
                    <dd className="mt-0.5" data-testid="drawer-meta-date">
                      <UtcTimestamp value={evidence.created_at} showSeconds />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary">Importateur</dt>
                    <dd className="mt-0.5 text-primary" data-testid="drawer-meta-importer">
                      {evidence.imported_by || 'Non renseigné'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-secondary">Provenance</dt>
                    <dd className="mt-0.5 text-secondary" data-testid="drawer-meta-provenance">
                      <span title="Champ absent du schéma EvidenceRead du contrat openapi.json">
                        Non renseignée par le contrat
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>

              {/* 3. Historique d'ingestion */}
              <section
                aria-labelledby="section-ingestion-history-title"
                className="space-y-3 rounded-lg border border-subtle bg-canvas p-4"
                data-testid="section-ingestion-history"
              >
                <div className="flex items-center justify-between">
                  <h3
                    id="section-ingestion-history-title"
                    className="flex items-center gap-1.5 text-small font-semibold uppercase tracking-wider text-secondary"
                  >
                    <Activity
                      className="h-3.5 w-3.5 text-primary-text"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>Historique d’ingestion</span>
                  </h3>
                </div>

                {evidence.ingestion_runs && evidence.ingestion_runs.length > 0 ? (
                  <div className="space-y-3">
                    {evidence.ingestion_runs.map((run, index) => {
                      const runStatus = formatIngestionStatus(run.status)
                      return (
                        <div
                          key={run.id || index}
                          className="space-y-2 rounded-md border border-subtle bg-surface p-3"
                          data-testid={`ingestion-run-item-${run.id || index}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-mono text-mono text-secondary">
                              ID : {run.id}
                            </span>
                            <Badge
                              variant={
                                runStatus.isIntegrity
                                  ? 'success'
                                  : runStatus.isFailed
                                    ? 'critical'
                                    : 'primary'
                              }
                              data-testid={`drawer-ingestion-badge-${run.id || index}`}
                            >
                              {runStatus.isIntegrity ? (
                                <CheckCircle2
                                  className="h-3 w-3 text-success"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              ) : runStatus.isFailed ? (
                                <AlertTriangle
                                  className="h-3 w-3 text-critical"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              ) : (
                                <Clock
                                  className="h-3 w-3 text-primary-text"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                              )}
                              <span>{runStatus.label}</span>
                            </Badge>
                          </div>

                          <div className="grid grid-cols-1 gap-2 font-mono text-mono text-secondary sm:grid-cols-2">
                            <div>
                              Début : <UtcTimestamp value={run.started_at} showSeconds />
                            </div>
                            <div>
                              Fin :{' '}
                              {run.completed_at ? (
                                <UtcTimestamp value={run.completed_at} showSeconds />
                              ) : (
                                'En cours'
                              )}
                            </div>
                          </div>

                          {run.error_message && (
                            <div
                              className="flex items-start gap-2 rounded-sm border border-critical bg-canvas p-2.5 text-small text-primary"
                              data-testid="drawer-ingestion-error-message"
                            >
                              <AlertTriangle
                                className="mt-0.5 h-4 w-4 shrink-0 text-critical"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <div className="space-y-0.5">
                                <span className="font-semibold text-primary">
                                  Erreur d’ingestion :
                                </span>{' '}
                                <span className="text-secondary">{run.error_message}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="rounded-md border border-subtle bg-surface p-3 text-small text-secondary">
                    <p>Aucune exécution d’ingestion retournée par l’API.</p>
                  </div>
                )}

                {evidence.error_message &&
                  !evidence.ingestion_runs?.some((r) => r.error_message) && (
                    <div
                      className="flex items-start gap-2 rounded-sm border border-critical bg-surface p-2.5 text-small text-primary"
                      data-testid="drawer-top-error-message"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-critical"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span>{evidence.error_message}</span>
                    </div>
                  )}
              </section>

              {/* 4. Observations produites & DP-04 */}
              <section
                aria-labelledby="section-observations-title"
                className="space-y-3 rounded-lg border border-subtle bg-canvas p-4"
                data-testid="section-observations"
              >
                <div className="flex items-center justify-between">
                  <h3
                    id="section-observations-title"
                    className="flex items-center gap-1.5 text-small font-semibold uppercase tracking-wider text-secondary"
                  >
                    <FileText
                      className="h-3.5 w-3.5 text-primary-text"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span>Observations produites</span>
                  </h3>
                  <Badge variant="primary" data-testid="evidence-drawer-observation-count">
                    Décompte : {observationCount} observation{observationCount > 1 ? 's' : ''}
                  </Badge>
                </div>

                {observationCount === 0 ? (
                  <div
                    className="rounded-md border border-subtle bg-surface p-6 text-center"
                    data-testid="evidence-drawer-no-observations"
                  >
                    <p className="text-small italic text-secondary">
                      Aucune observation extraite pour cette preuve
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {observations.map((obs) => {
                      const rawContent =
                        obs.raw_text ||
                        (obs.normalized_content
                          ? JSON.stringify(obs.normalized_content, null, 2)
                          : '')
                      const truncationResult = truncateObservationContent(rawContent)

                      return (
                        <div
                          key={obs.id}
                          className="space-y-2.5 rounded-md border border-subtle bg-surface p-3"
                          data-testid={`observation-item-${obs.id}`}
                        >
                          <div className="flex items-center justify-between gap-2 text-small">
                            <span className="font-semibold text-primary">
                              Outil :{' '}
                              <span className="font-mono text-mono text-primary-text">
                                {obs.tool_name}
                              </span>
                            </span>
                            {obs.timestamp_utc && (
                              <UtcTimestamp value={obs.timestamp_utc} showSeconds />
                            )}
                          </div>

                          {obs.source_location && (
                            <p className="font-mono text-mono text-secondary">
                              Emplacement : {obs.source_location}
                            </p>
                          )}

                          <div className="overflow-x-auto rounded-sm border border-subtle bg-canvas p-2.5">
                            <pre
                              className="max-h-60 overflow-y-auto whitespace-pre-wrap break-all font-mono text-mono text-primary"
                              data-testid={`observation-preview-${obs.id}`}
                            >
                              {truncationResult.previewText}
                            </pre>
                          </div>

                          {truncationResult.isTruncated && (
                            <div
                              className="flex flex-col justify-between gap-2 rounded-sm border border-warning/60 bg-raised p-2.5 sm:flex-row sm:items-center"
                              data-testid="dp04-truncation-notice"
                            >
                              <div className="text-small text-secondary">
                                <span className="font-semibold text-warning">Aperçu tronqué</span> :
                                dépasse{' '}
                                {truncationResult.truncationReason === 'lines'
                                  ? '500 lignes'
                                  : truncationResult.truncationReason === 'bytes'
                                    ? '64 Ko'
                                    : '500 lignes et 64 Ko'}{' '}
                                ({truncationResult.totalLines} lignes,{' '}
                                {formatFileSize(truncationResult.totalBytes)}).
                              </div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  handleDownloadObservation(obs, evidence.original_name)
                                }
                                data-testid="download-full-observation-btn"
                                title="Télécharger l’observation brute intégrale"
                                className="shrink-0"
                              >
                                <Download
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.5}
                                  aria-hidden="true"
                                />
                                <span>Télécharger l’observation intégrale</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
