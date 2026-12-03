import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RotateCw,
  Clock,
  FileCode,
} from 'lucide-react'
import { Badge } from '../../../components/ui/Badge'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  NetworkCutoffState,
} from '../../../components/feedback/StateView'
import type { EvidenceInventoryItem } from '../types'
import { EvidenceApiError } from '../services/evidenceService'
import { formatIngestionStatus } from '../constants'
import { formatFileSize } from '../utils/fileValidation'

export interface EvidenceTableProps {
  readonly caseId: string
  readonly evidences: readonly EvidenceInventoryItem[]
  readonly total: number
  readonly isLoading: boolean
  readonly isFetching: boolean
  readonly isError: boolean
  readonly error: Error | EvidenceApiError | null
  readonly isForbidden: boolean
  readonly isNetworkCutoff: boolean
  readonly onRefetch: () => void
  readonly onRetryConnection: () => void
  readonly onSelectEvidence?: (evidenceId: string) => void
}

/**
 * Tableau d'inventaire des preuves avec suivi d'ingestion (Story 13.1 / F3.2).
 * Conforme au Design System V1 : 7 colonnes, Sha256Hash, UtcTimestamp, Badge, StateView,
 * sans couleur en dur, ni ombre portée, ni icône interdite.
 */
export function EvidenceTable({
  caseId,
  evidences,
  total,
  isLoading,
  isFetching,
  isError,
  error,
  isForbidden,
  isNetworkCutoff,
  onRefetch,
  onRetryConnection,
  onSelectEvidence,
}: EvidenceTableProps) {
  const navigate = useNavigate()

  const handleSelectEvidence = (evidenceId: string) => {
    if (onSelectEvidence) {
      onSelectEvidence(evidenceId)
    } else {
      navigate(`/cases/${caseId}/evidence/${evidenceId}`)
    }
  }

  return (
    <div className="space-y-4" data-testid="evidence-inventory-section">
      {/* En-tête du registre avec indicateur de synchronisation discret */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-3">
        <div className="flex items-baseline gap-3">
          <h2 className="font-display text-h2 text-primary">Inventaire des preuves</h2>
          <span className="text-small text-secondary">
            {total} élément{total > 1 ? 's' : ''}
          </span>
        </div>

        {isFetching && !isLoading && (
          <div
            className="flex items-center gap-1.5 rounded-sm border border-subtle bg-surface px-2.5 py-1 text-small text-primary-text"
            data-testid="evidence-polling-indicator"
            aria-live="polite"
          >
            <RotateCw
              className="h-3.5 w-3.5 animate-spin text-primary-text"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Synchronisation de l’ingestion...</span>
          </div>
        )}
      </div>

      {/* État DP-05 : Arrêt de l'interrogation en cas de coupure prolongée */}
      {isNetworkCutoff && (
        <NetworkCutoffState
          data-testid="dp05-network-cutoff-banner"
          retryTestId="retry-connection-btn"
          title="Connexion interrompue"
          message="La scrutation de l’ingestion a été interrompue suite à une rupture prolongée de connectivité réseau avec le serveur."
          onRetryConnection={onRetryConnection}
        />
      )}

      {/* État 403 Forbidden sur le registre */}
      {isForbidden && (
        <ForbiddenState
          data-testid="evidence-forbidden-banner"
          title="Accès non autorisé"
          message="Vous ne disposez pas des habilitations nécessaires pour consulter les preuves de ce dossier."
        />
      )}

      {/* État d'erreur générique / 5xx avec bouton Réessayer */}
      {isError && !isForbidden && !isNetworkCutoff && (
        <ErrorState
          data-testid="evidence-table-error"
          title="Erreur de chargement du registre des preuves"
          message={
            error?.message ||
            'Impossible de récupérer les preuves du dossier. Une anomalie est survenue.'
          }
          onRetry={onRefetch}
          retryTestId="retry-evidence-fetch-btn"
        />
      )}

      {/* Tableau des preuves */}
      {!isForbidden && !isError && (
        <div className="overflow-hidden rounded-lg border border-subtle bg-surface">
          {isLoading ? (
            <LoadingSkeleton
              data-testid="evidence-table-loading"
              label="Chargement de l’inventaire des preuves"
              rows={4}
              className="border-none"
            />
          ) : evidences.length === 0 ? (
            <EmptyState
              data-testid="evidence-inventory-empty-state"
              icon={<FileCode className="h-10 w-10 text-secondary" strokeWidth={1.5} />}
              title="Aucune preuve déposée"
              description="Importez un artefact ci-dessus pour démarrer."
              className="border-none"
            />
          ) : (
            <div className="overflow-x-auto">
              <table
                className="w-full text-left text-small text-primary"
                data-testid="evidence-inventory-table"
              >
                <thead className="border-b border-subtle bg-raised text-small font-semibold uppercase tracking-wider text-secondary">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Nom
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Type détecté
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Taille
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Empreinte SHA-256
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Date d’ajout (UTC)
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Provenance
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Statut d’ingestion
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle">
                  {evidences.map((item) => {
                    const statusInfo = formatIngestionStatus(item.ingestionStatus)

                    return (
                      <tr
                        key={item.id}
                        id={`evidence-row-${item.id}`}
                        data-testid={`evidence-row-${item.id}`}
                        tabIndex={0}
                        role="button"
                        aria-label={`Inspecter la preuve ${item.original_name}`}
                        onClick={() => handleSelectEvidence(item.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            handleSelectEvidence(item.id)
                          }
                        }}
                        className="cursor-pointer transition-colors duration-fast hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-text"
                      >
                        <td className="px-4 py-3 font-medium text-primary">
                          <span className="break-all" title={item.original_name}>
                            {item.original_name}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-secondary">
                          <span className="font-mono text-mono">{item.detected_type || '—'}</span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 font-mono text-mono text-secondary">
                          {formatFileSize(item.file_size)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3">
                          {item.sha256 ? (
                            <Sha256Hash
                              hash={item.sha256}
                              truncate
                              data-testid={`sha256-hash-${item.id}`}
                              copyButtonTestId={`copy-sha256-btn-${item.id}`}
                            />
                          ) : (
                            <span className="text-small italic text-secondary">
                              En cours de calcul...
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3">
                          <UtcTimestamp value={item.created_at} showSeconds />
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-secondary">
                          <span>{item.imported_by || 'Dépôt direct'}</span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3">
                          {statusInfo.isIntegrity ? (
                            <Badge variant="success" data-testid={`status-badge-${item.id}`}>
                              <CheckCircle2
                                className="h-3.5 w-3.5 text-success"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span>{statusInfo.label}</span>
                            </Badge>
                          ) : statusInfo.isFailed ? (
                            <Badge
                              variant="critical"
                              title={
                                item.ingestionErrorMessage || 'Échec de traitement cryptographique'
                              }
                              data-testid={`status-badge-${item.id}`}
                            >
                              <AlertTriangle
                                className="h-3.5 w-3.5 text-critical"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span>{statusInfo.label}</span>
                            </Badge>
                          ) : statusInfo.label === 'EN COURS' ? (
                            <Badge variant="primary" data-testid={`status-badge-${item.id}`}>
                              <RotateCw
                                className="h-3 w-3 animate-spin text-primary-text"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span>
                                {statusInfo.label}
                                {item.ingestionProgress > 0 ? ` (${item.ingestionProgress}%)` : ''}
                              </span>
                            </Badge>
                          ) : statusInfo.label === 'EN ATTENTE' ? (
                            <Badge variant="default" data-testid={`status-badge-${item.id}`}>
                              <Clock
                                className="h-3 w-3 text-secondary"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span>{statusInfo.label}</span>
                            </Badge>
                          ) : (
                            <Badge variant="warning" data-testid={`status-badge-${item.id}`}>
                              <AlertCircle
                                className="h-3.5 w-3.5 text-warning"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              <span>{statusInfo.label}</span>
                            </Badge>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
