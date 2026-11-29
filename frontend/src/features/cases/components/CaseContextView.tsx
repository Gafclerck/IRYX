import { Link } from 'react-router-dom'
import { ArrowRight, Calendar, Clock, Database, Edit3, Server } from 'lucide-react'
import type { CaseDetail, CaseStatus } from '../../../api/cases-types'
import { CASE_STATUS_LABELS } from '../../../api/cases-types'
import type { components } from '../../../api/schema'
import { UtcTimestamp } from '../../../components/common'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '../../../components/ui'
import { CasesStatusBadge } from './CasesStatusBadge'
import { CaseStatusSelector } from './CaseStatusSelector'
import { CaseMembersList } from './CaseMembersList'

type InvestigationRunOut = components['schemas']['InvestigationRunOut']

export interface CaseContextViewProps {
  readonly caseData: CaseDetail
  readonly latestRun?: InvestigationRunOut | null
  readonly onEdit: () => void
  readonly onStatusChange?: (newStatus: CaseStatus) => void | Promise<void>
  readonly isUpdatingStatus?: boolean
  readonly isReadOnly?: boolean
}

function resolveNextStep(
  caseData: CaseDetail,
  latestRun?: InvestigationRunOut | null,
): { label: string; description: string; to: string; badge: string } {
  if (caseData.evidence_count === 0) {
    return {
      label: 'Déposer des preuves',
      description: 'Aucune preuve scellée. Déposez un artefact pour initialiser l’ingestion.',
      to: `/cases/${caseData.id}/evidence`,
      badge: 'Étape 2 — Preuves',
    }
  }
  if (!latestRun) {
    return {
      label: 'Préparer et lancer l’analyse',
      description: `${caseData.evidence_count} preuve(s) disponible(s). Vérifiez l’intégrité et lancez une session.`,
      to: `/cases/${caseData.id}/evidence`,
      badge: 'Étape 2 — Preuves',
    }
  }
  const phase = latestRun.current_phase
  if (
    phase === 'gate_h1' ||
    phase === 'waiting_h1' ||
    phase === 'planner' ||
    phase === 'planning'
  ) {
    return {
      label: 'Arbitrer le plan (Porte H1)',
      description: 'La séquence proposée par le Planner requiert une décision humaine.',
      to: `/cases/${caseData.id}/plan`,
      badge: 'Étape 3 — Plan H1',
    }
  }
  if (
    latestRun.status === 'running' ||
    latestRun.status === 'pending' ||
    latestRun.status === 'paused'
  ) {
    return {
      label: 'Superviser les agents',
      description: 'Une session d’orchestration est active sur ce dossier.',
      to: `/cases/${caseData.id}/run`,
      badge: 'Étape 4 — Agents',
    }
  }
  if (
    phase === 'gate_h2' ||
    phase === 'waiting_h2' ||
    phase === 'gate_h3' ||
    phase === 'waiting_h3'
  ) {
    return {
      label: 'Arbitrer les portes H2 / H3',
      description: 'Des constats attendent une validation humaine avant compilation du rapport.',
      to: `/cases/${caseData.id}/review`,
      badge: 'Étape 6 — Revue H2/H3',
    }
  }
  if (latestRun.status === 'completed') {
    return {
      label: 'Consulter les résultats',
      description:
        'La session d’investigation est terminée. Explorez la chronologie et les rapports.',
      to: `/cases/${caseData.id}/results`,
      badge: 'Étape 5 — Résultats',
    }
  }
  return {
    label: 'Voir le suivi d’exécution',
    description: 'Consultez l’état de la dernière session d’investigation.',
    to: `/cases/${caseData.id}/run`,
    badge: 'Étape 4 — Agents',
  }
}

export function CaseContextView({
  caseData,
  latestRun = null,
  onEdit,
  onStatusChange,
  isUpdatingStatus = false,
  isReadOnly = false,
}: CaseContextViewProps) {
  const hasDescription = Boolean(caseData.description && caseData.description.trim().length > 0)
  const hasSystems = Boolean(
    caseData.affected_systems && caseData.affected_systems.trim().length > 0,
  )
  const nextStep = resolveNextStep(caseData, latestRun)

  return (
    <div className="space-y-6" data-testid="case-context-view">
      {/* En-tête et actions */}
      <div className="flex flex-col gap-4 border-b border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-h1 text-primary" data-testid="case-view-title">
              {caseData.title}
            </h1>
            <div data-testid="case-view-status">
              <CasesStatusBadge status={caseData.status} uppercase />
            </div>
            <div data-testid="case-view-status-selector">
              <CaseStatusSelector
                currentStatus={caseData.status}
                onStatusChange={onStatusChange || (() => {})}
                isUpdating={isUpdatingStatus}
                isReadOnly={isReadOnly || !onStatusChange}
              />
            </div>
          </div>
          <p className="text-small text-secondary">
            Étape 1 — Cadrage administratif et vue d'ensemble de l'enquête
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onEdit}
          disabled={isReadOnly}
          data-testid="edit-case-btn"
          aria-label="Modifier le contexte du dossier"
        >
          <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>Modifier</span>
        </Button>
      </div>

      {/* Carte synthèse : État de l'investigation & Prochaine action */}
      <Card className="border-primary-text/40 bg-surface" data-testid="case-next-action-card">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">{nextStep.badge}</Badge>
              <span className="inline-flex items-center gap-1.5 font-mono text-small text-secondary">
                <Database className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                {caseData.evidence_count} preuve{caseData.evidence_count > 1 ? 's' : ''}
              </span>
              {latestRun && (
                <span className="font-mono text-small text-secondary">
                  Session :{' '}
                  {{
                    pending: 'En attente',
                    running: 'En cours',
                    paused: 'En pause',
                    completed: 'Terminée',
                    failed: 'Échouée',
                  }[latestRun.status] ?? latestRun.status}
                </span>
              )}
            </div>
            <h2 className="font-display text-h3 text-primary">
              État de l'investigation &amp; Prochaine action
            </h2>
            <p className="text-body text-secondary">{nextStep.description}</p>
          </div>

          <Button asChild variant="primary" size="md" className="shrink-0">
            <Link to={nextStep.to} data-testid="case-next-action-link">
              <span>{nextStep.label}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Grille principale des informations */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card aria-labelledby="case-info-heading" data-testid="case-info-section">
          <CardHeader>
            <CardTitle id="case-info-heading" className="text-h3">
              Description de l'incident
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="text-small font-semibold text-secondary">Description détaillée</div>
              <div
                className={`min-h-[90px] whitespace-pre-wrap rounded-md border border-subtle bg-canvas p-3 text-body leading-relaxed ${
                  hasDescription ? 'text-primary' : 'text-secondary'
                }`}
                data-testid="case-view-description"
              >
                {hasDescription ? caseData.description : 'Aucune description fournie'}
              </div>
            </div>

            <div className="border-t border-subtle pt-3 text-small text-secondary">
              <span className="font-semibold text-primary">Statut du dossier :</span>{' '}
              <span>
                {caseData.status && caseData.status in CASE_STATUS_LABELS
                  ? CASE_STATUS_LABELS[caseData.status as CaseStatus]
                  : 'Non défini'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card aria-labelledby="case-tech-heading" data-testid="case-tech-section">
          <CardHeader>
            <CardTitle id="case-tech-heading" className="text-h3">
              Cadrage technique et temporalité
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-small">
                <span className="flex items-center gap-1.5 font-semibold text-primary">
                  <Calendar
                    className="h-3.5 w-3.5 text-primary-text"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Date de l'incident (UTC)
                </span>
                <Badge variant="outline">Lecture seule</Badge>
              </div>
              <div
                className="rounded-md border border-subtle bg-canvas p-2.5 font-mono text-mono text-primary"
                data-testid="case-view-incident-date"
              >
                {caseData.incident_date ? (
                  <UtcTimestamp value={caseData.incident_date} className="text-primary" />
                ) : (
                  'Non renseignée'
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-small">
                <span className="flex items-center gap-1.5 font-semibold text-primary">
                  <Server
                    className="h-3.5 w-3.5 text-primary-text"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  Systèmes concernés
                </span>
                <Badge variant="outline">Lecture seule</Badge>
              </div>
              <div
                className={`rounded-md border border-subtle bg-canvas p-2.5 text-body ${
                  hasSystems ? 'text-primary' : 'text-secondary'
                }`}
                data-testid="case-view-affected-systems"
              >
                {hasSystems ? caseData.affected_systems : 'Aucun système spécifié'}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-subtle pt-3 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-small text-secondary">
                  <Clock
                    className="h-3 w-3 text-primary-text"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>Dernière activité (UTC)</span>
                </div>
                <div data-testid="case-view-updated-at">
                  <UtcTimestamp value={caseData.updated_at} className="text-primary" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1 text-small text-secondary">
                  <Clock
                    className="h-3 w-3 text-primary-text"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>Date de création (UTC)</span>
                </div>
                <div data-testid="case-view-created-at">
                  <UtcTimestamp value={caseData.created_at} className="text-primary" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <CaseMembersList members={caseData.members} />
    </div>
  )
}
