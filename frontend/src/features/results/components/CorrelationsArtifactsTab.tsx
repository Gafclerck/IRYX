import { AlertOctagon, CheckCircle2, Clock, GitCompareArrows, Wrench } from 'lucide-react'
import { AgentBadge } from '../../../components/common/AgentBadge'
import { SeverityBadge } from '../../../components/common/SeverityBadge'
import { Sha256Hash } from '../../../components/common/Sha256Hash'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
} from '../../../components/feedback/StateView'
import { Badge } from '../../../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card'
import {
  CORRELATIONS_EMPTY_DESCRIPTION,
  CORRELATIONS_EMPTY_TITLE,
  TOOL_STATUS_LABELS,
} from '../constants'
import { useCorrelations } from '../hooks/useCorrelations'
import { useToolExecutions } from '../hooks/useToolExecutions'
import type { TimelineEntry, ToolExecutionRead } from '../types'
import { timelineEventToEntry } from '../utils/timelineEntry'

export interface CorrelationsArtifactsTabProps {
  readonly caseId: string
  readonly enabled?: boolean
  readonly onOpenSource: (entry: TimelineEntry, origin: HTMLElement) => void
}

function ToolStatusBadge({ status }: { readonly status: ToolExecutionRead['status'] | string }) {
  const label = TOOL_STATUS_LABELS[status] ?? `ÉTAT INCONNU (${status})`
  if (status === 'success') {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3 text-success" strokeWidth={1.5} aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    )
  }
  if (status === 'error') {
    return (
      <Badge variant="critical">
        <AlertOctagon className="h-3 w-3 text-critical" strokeWidth={1.5} aria-hidden="true" />
        <span>{label}</span>
      </Badge>
    )
  }
  return (
    <Badge variant="warning">
      <Clock className="h-3 w-3 text-warning" strokeWidth={1.5} aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  )
}

/**
 * Onglet « Corrélations & Artefacts » (Story 14.1).
 * Combine GET /timeline/correlations et GET /tool-executions.
 */
export function CorrelationsArtifactsTab({
  caseId,
  enabled = true,
  onOpenSource,
}: CorrelationsArtifactsTabProps) {
  const correlations = useCorrelations({ caseId, enabled })
  const toolExecutions = useToolExecutions({ caseId, enabled })

  if (correlations.isForbidden || toolExecutions.isForbidden) {
    return (
      <ForbiddenState
        title="Accès refusé"
        message="Vous n'avez pas accès aux corrélations et artefacts de ce dossier."
        data-testid="correlations-forbidden-state"
      />
    )
  }

  return (
    <div className="space-y-6" data-testid="results-correlations-tab-panel">
      {/* Section 1 : Groupes de corrélation multi-sources */}
      <section aria-labelledby="correlations-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="correlations-heading"
            className="flex items-center gap-2 font-display text-h2 text-primary"
          >
            <GitCompareArrows
              className="h-5 w-5 text-primary-text"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Corrélations multi-sources</span>
          </h2>
          <Badge variant="outline" data-testid="correlations-count-badge">
            {correlations.groups.length} groupe{correlations.groups.length > 1 ? 's' : ''}
          </Badge>
        </div>

        {correlations.isLoading ? (
          <LoadingSkeleton
            rows={3}
            label="Chargement des corrélations multi-sources"
            data-testid="correlations-loading"
          />
        ) : correlations.isError ? (
          <ErrorState
            title="Erreur de chargement des corrélations"
            message={correlations.errorMessage ?? 'Impossible de charger les corrélations.'}
            onRetry={correlations.refetch}
            retryTestId="correlations-retry-btn"
            data-testid="correlations-error-state"
          />
        ) : correlations.groups.length === 0 ? (
          <EmptyState
            title={CORRELATIONS_EMPTY_TITLE}
            description={CORRELATIONS_EMPTY_DESCRIPTION}
            data-testid="correlations-empty-state"
          />
        ) : (
          <div className="space-y-4" data-testid="correlations-groups-list">
            {correlations.groups.map((group) => {
              const events = group.events ?? []
              const tools = group.tools ?? []
              const sources = group.sources ?? group.evidence_ids ?? []

              return (
                <Card
                  key={group.correlation_id}
                  className="border-subtle bg-surface"
                  data-testid={`correlation-group-${group.correlation_id}`}
                >
                  <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="primary" className="font-mono">
                          {group.correlation_marker}
                        </Badge>
                        {group.is_multi_source && <Badge variant="outline">Multi-sources</Badge>}
                        {group.is_multi_tool && <Badge variant="outline">Multi-outils</Badge>}
                      </div>
                      <CardTitle className="text-h3">{group.finding_title}</CardTitle>
                    </div>
                    <SeverityBadge severity={group.finding.severity} />
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <dl className="grid grid-cols-1 gap-3 text-small sm:grid-cols-3">
                      <div>
                        <dt className="font-semibold text-secondary">Outils impliqués</dt>
                        <dd className="mt-1 flex flex-wrap gap-1.5">
                          {tools.length > 0 ? (
                            tools.map((tool) => (
                              <Badge key={tool} variant="outline">
                                {tool}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-secondary">—</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-secondary">Sources liées</dt>
                        <dd className="mt-1 flex flex-wrap gap-1.5 font-mono text-mono text-primary">
                          {sources.length > 0 ? sources.join(', ') : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-secondary">Fenêtre UTC</dt>
                        <dd className="mt-1 flex flex-wrap items-center gap-1.5">
                          <UtcTimestamp value={group.start_time} showSeconds />
                          <span className="text-secondary">→</span>
                          <UtcTimestamp value={group.end_time} showSeconds />
                        </dd>
                      </div>
                    </dl>

                    {events.length > 0 && (
                      <div className="space-y-2 border-t border-subtle pt-3">
                        <p className="text-small font-semibold uppercase tracking-wider text-secondary">
                          Événements corrélés ({events.length})
                        </p>
                        <ul className="space-y-2">
                          {events.map((evt) => {
                            const entry = timelineEventToEntry(evt)
                            return (
                              <li
                                key={evt.observation_id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-subtle bg-canvas px-3 py-2"
                              >
                                <div className="min-w-0 flex-1 space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={(e) => onOpenSource(entry, e.currentTarget)}
                                    className="block text-left text-body font-semibold text-primary hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text"
                                    data-testid={`correlation-open-source-${evt.observation_id}`}
                                  >
                                    {entry.summaryLabel}
                                  </button>
                                  <p className="truncate font-mono text-small text-secondary">
                                    {entry.sourceLabel}
                                  </p>
                                </div>
                                <UtcTimestamp value={evt.timestamp_utc} showSeconds />
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>

      {/* Section 2 : Exécutions d'outils forensiques & artefacts */}
      <section aria-labelledby="tool-executions-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="tool-executions-heading"
            className="flex items-center gap-2 font-display text-h2 text-primary"
          >
            <Wrench className="h-5 w-5 text-primary-text" strokeWidth={1.5} aria-hidden="true" />
            <span>Exécutions d’outils &amp; artefacts</span>
          </h2>
          <Badge variant="outline" data-testid="tool-executions-count-badge">
            {toolExecutions.executions.length} exécution
            {toolExecutions.executions.length > 1 ? 's' : ''}
          </Badge>
        </div>

        {toolExecutions.isLoading ? (
          <LoadingSkeleton
            rows={3}
            label="Chargement des exécutions d'outils"
            data-testid="tool-executions-loading"
          />
        ) : toolExecutions.isError ? (
          <ErrorState
            title="Erreur de chargement des exécutions d'outils"
            message={
              toolExecutions.errorMessage ?? "Impossible de charger les exécutions d'outils."
            }
            onRetry={toolExecutions.refetch}
            retryTestId="tool-executions-retry-btn"
            data-testid="tool-executions-error-state"
          />
        ) : toolExecutions.executions.length === 0 ? (
          <EmptyState
            title="Aucune exécution d’outil enregistrée"
            description="Les traces d’exécution de la passerelle forensique apparaîtront ici."
            data-testid="tool-executions-empty-state"
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-subtle bg-surface">
            <table className="w-full border-collapse text-left" data-testid="tool-executions-table">
              <thead>
                <tr className="border-b border-subtle bg-raised text-small font-semibold uppercase tracking-wider text-secondary">
                  <th className="px-4 py-3">Outil</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Durée</th>
                  <th className="px-4 py-3">Empreinte résultat SHA-256</th>
                  <th className="px-4 py-3">Horodatage UTC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle text-body">
                {toolExecutions.executions.map((exec) => (
                  <tr
                    key={exec.id}
                    className="transition-colors duration-fast hover:bg-raised"
                    data-testid={`tool-execution-row-${exec.id}`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-primary">{exec.tool_name}</div>
                      <div className="font-mono text-small text-secondary">
                        v{exec.tool_version}
                      </div>
                      {exec.error_message && (
                        <p className="mt-1 text-small text-secondary">{exec.error_message}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <AgentBadge label={exec.agent_role} />
                    </td>
                    <td className="px-4 py-3">
                      <ToolStatusBadge status={exec.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-mono text-primary">
                      {exec.duration_ms} ms
                    </td>
                    <td className="px-4 py-3">
                      <Sha256Hash
                        hash={exec.result_sha256}
                        emptyLabel="Aucun artefact"
                        copyLabel="Copier l'empreinte du résultat"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <UtcTimestamp value={exec.created_at} showSeconds />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
