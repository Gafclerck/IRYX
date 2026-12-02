import { AlertTriangle, RotateCw } from 'lucide-react'
import { AgentBadge } from '../../../components/common/AgentBadge'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { AGENT_RETRY_UNAVAILABLE_NOTE } from '../constants'
import type { AgentCardData } from '../types'

export interface AgentCardProps {
  readonly agent: AgentCardData
}

function resolveBadgeVariant(statusLabel: string, isFailed: boolean) {
  if (isFailed) return 'critical' as const
  if (statusLabel === 'TERMINÉ') return 'success' as const
  if (statusLabel === 'EN COURS') return 'agent' as const
  return 'default' as const
}

/**
 * Carte d'un agent IA spécialisé (Story 13.3 / F4.3).
 * Le statut `ÉCHEC` utilise un fond sombre `bg-canvas`, bordure `border-critical`
 * et libellé `text-primary` conforme à la matrice de contraste WCAG V1 (section 4.3).
 */
export function AgentCard({ agent }: AgentCardProps) {
  const badgeVariant = resolveBadgeVariant(agent.statusLabel, agent.isFailed)

  return (
    <article
      className="space-y-3 rounded-lg border border-subtle bg-surface p-4"
      aria-label={`Agent ${agent.name}`}
      data-testid={`run-agent-card-${agent.key}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {agent.isFailed && (
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-critical"
                strokeWidth={1.5}
                aria-label="Agent en échec"
                data-testid={`run-agent-failed-icon-${agent.key}`}
              />
            )}
            <h3 className="font-display text-body-strong uppercase tracking-wide text-primary">
              {agent.name}
            </h3>
          </div>
          <AgentBadge label={`IA · ${agent.name}`} />
        </div>
        <Badge variant={badgeVariant} data-testid={`run-agent-status-${agent.key}`}>
          {agent.isFailed && (
            <AlertTriangle className="h-3 w-3 text-critical" strokeWidth={1.5} aria-hidden="true" />
          )}
          <span>{agent.statusLabel}</span>
        </Badge>
      </div>

      <dl className="space-y-1.5 text-small text-secondary">
        <div className="flex justify-between gap-3">
          <dt className="text-secondary">Temps écoulé</dt>
          <dd
            className="font-mono text-mono text-primary"
            data-testid={`run-agent-elapsed-${agent.key}`}
          >
            {agent.elapsedLabel}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-secondary">Progression</dt>
          <dd
            className="font-mono text-mono text-secondary"
            data-testid={`run-agent-progress-${agent.key}`}
          >
            {agent.progressLabel}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-secondary">Dernier message</dt>
          <dd className="text-secondary" data-testid={`run-agent-message-${agent.key}`}>
            {agent.lastMessageLabel}
          </dd>
        </div>
      </dl>

      <div
        className="h-2 overflow-hidden rounded-sm border border-subtle bg-canvas"
        aria-label={`Jauge d'avancement : ${agent.progressLabel}`}
        data-testid={`run-agent-progress-gauge-${agent.key}`}
      >
        <div
          className={
            agent.isFailed
              ? 'h-full bg-critical'
              : agent.hasPartialErrors
                ? 'h-full bg-warning'
                : agent.progressPercent !== null
                  ? agent.statusLabel === 'TERMINÉ'
                    ? 'h-full bg-success'
                    : 'h-full bg-agent'
                  : agent.statusLabel === 'EN COURS'
                    ? 'h-full w-1/2 animate-pulse bg-agent'
                    : 'h-full w-0'
          }
          style={
            agent.progressPercent !== null
              ? { width: `${agent.progressPercent}%` }
              : undefined
          }
        />
      </div>

      {(agent.isFailed || agent.hasPartialErrors) && (
        <div className="space-y-2 border-t border-subtle pt-3">
          <p className="text-small text-primary" data-testid={`run-agent-diagnostic-${agent.key}`}>
            {agent.hasPartialErrors && !agent.isFailed ? 'Avertissement : ' : 'Diagnostic : '}
            {agent.diagnosticLabel}
          </p>
          {agent.isFailed && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled
              title={AGENT_RETRY_UNAVAILABLE_NOTE}
              data-testid={`run-agent-retry-${agent.key}`}
            >
            <RotateCw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>Réessayer cet agent (Indisponible)</span>
          </Button>
          )}
        </div>
      )}
    </article>
  )
}
