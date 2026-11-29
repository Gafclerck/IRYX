import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, CircleHelp, Lightbulb, XCircle } from 'lucide-react'
import { AgentBadge } from '../../../components/common/AgentBadge'
import { SeverityBadge } from '../../../components/common/SeverityBadge'
import { UtcTimestamp } from '../../../components/common/UtcTimestamp'
import {
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
} from '../../../components/feedback/StateView'
import { Badge } from '../../../components/ui/Badge'
import { Button } from '../../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card'
import { HYPOTHESES_EMPTY_DESCRIPTION, HYPOTHESES_EMPTY_TITLE } from '../constants'
import { useResultsFindings } from '../hooks/useResultsFindings'

export interface HypothesesTabProps {
  readonly caseId: string
  readonly enabled?: boolean
}

const FINDING_TYPE_LABELS: Record<string, string> = {
  fact: 'Fait',
  inference: 'Inférence',
  hypothesis: 'Hypothèse',
}

const FINDING_CONFIDENCE_LABELS: Record<string, string> = {
  low: 'Faible',
  medium: 'Moyenne',
  high: 'Élevée',
}

function FindingStatusBadge({ status }: { readonly status: string }) {
  if (status === 'validated') {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3 text-success" strokeWidth={1.5} aria-hidden="true" />
        <span>VALIDÉ</span>
      </Badge>
    )
  }
  if (status === 'rejected') {
    return (
      <Badge variant="critical">
        <XCircle className="h-3 w-3 text-critical" strokeWidth={1.5} aria-hidden="true" />
        <span>REJETÉ</span>
      </Badge>
    )
  }
  return (
    <Badge variant="warning">
      <CircleHelp className="h-3 w-3 text-warning" strokeWidth={1.5} aria-hidden="true" />
      <span>{status === 'proposed' ? 'À EXAMINER' : `ÉTAT INCONNU (${status})`}</span>
    </Badge>
  )
}

/**
 * Onglet « Hypothèses » en lecture seule avant arbitrage humain H2 (Story 14.1).
 * Consomme GET /api/v1/cases/{case_id}/findings.
 */
export function HypothesesTab({ caseId, enabled = true }: HypothesesTabProps) {
  const { findings, isLoading, isError, isForbidden, errorMessage, refetch } = useResultsFindings({
    caseId,
    enabled,
  })

  if (isForbidden) {
    return (
      <ForbiddenState
        title="Accès refusé"
        message="Vous n'avez pas accès aux hypothèses de ce dossier."
        data-testid="hypotheses-forbidden-state"
      />
    )
  }

  if (isLoading) {
    return (
      <LoadingSkeleton
        rows={4}
        label="Chargement des hypothèses et constats"
        data-testid="hypotheses-loading"
      />
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Erreur de chargement des hypothèses"
        message={errorMessage ?? 'Impossible de charger les hypothèses.'}
        onRetry={refetch}
        retryTestId="hypotheses-retry-btn"
        data-testid="hypotheses-error-state"
      />
    )
  }

  if (findings.length === 0) {
    return (
      <EmptyState
        title={HYPOTHESES_EMPTY_TITLE}
        description={HYPOTHESES_EMPTY_DESCRIPTION}
        data-testid="hypotheses-empty-state"
      />
    )
  }

  return (
    <div className="space-y-4" data-testid="results-hypotheses-tab-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-subtle bg-surface p-4">
        <div className="flex items-start gap-3">
          <Lightbulb
            className="mt-0.5 h-5 w-5 shrink-0 text-agent"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="text-body-strong text-primary">
              Consultation en lecture seule avant arbitrage H2
            </p>
            <p className="text-small text-secondary">
              Les hypothèses et constats proposés par l’agent Analyste doivent être arbitrés en
              porte humaine H2 avant compilation du rapport.
            </p>
          </div>
        </div>
        <Button asChild variant="primary" size="sm">
          <Link to={`/cases/${caseId}/review`} data-testid="hypotheses-go-review-link">
            <span>Passer à la revue H2</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <div className="space-y-3" data-testid="hypotheses-list">
        {findings.map((finding) => (
          <Card
            key={finding.id}
            className="border-subtle bg-surface"
            data-testid={`hypothesis-card-${finding.id}`}
          >
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <AgentBadge label="Analyste IA" />
                  <SeverityBadge severity={finding.severity} />
                  <FindingStatusBadge status={finding.status} />
                </div>
                <CardTitle className="text-h3">{finding.title}</CardTitle>
              </div>
              <UtcTimestamp value={finding.created_at} showSeconds />
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-1 gap-3 text-small sm:grid-cols-3">
                <div>
                  <dt className="font-semibold text-secondary">Classification</dt>
                  <dd className="mt-0.5 text-primary">
                    {FINDING_TYPE_LABELS[finding.finding_type] ?? finding.finding_type}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-secondary">Confiance</dt>
                  <dd className="mt-0.5 text-primary">
                    {FINDING_CONFIDENCE_LABELS[finding.confidence] ?? finding.confidence}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-secondary">Observations liées</dt>
                  <dd className="mt-0.5 font-mono text-mono text-primary">
                    {finding.observation_refs && finding.observation_refs.length > 0
                      ? finding.observation_refs.join(', ')
                      : 'Aucune'}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
