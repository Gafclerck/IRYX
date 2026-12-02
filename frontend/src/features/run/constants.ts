import { formatInvestigationStatus } from '../plan/constants'
import type {
  ActivityEntry,
  AgentCardData,
  AgentKey,
  GatePauseInfo,
  InvestigationRunOut,
  PhaseOut,
  PhaseStatusDisplayInfo,
  RunStatusDisplayInfo,
  RunViewState,
} from './types'

/**
 * Référentiel des agents IA orchestrés dérivés des phases contractuelles (`PhaseName`).
 */
export const AGENT_PHASES: ReadonlyArray<{
  readonly key: AgentKey
  readonly name: string
  readonly phases: readonly string[]
}> = [
  { key: 'planner', name: 'Planner', phases: ['planner', 'planning'] },
  { key: 'executor', name: 'Executor', phases: ['executor', 'execution'] },
  { key: 'analyst', name: 'Analyst', phases: ['analyst', 'analysis'] },
  { key: 'verifier', name: 'Verifier', phases: ['verifier', 'verification'] },
  { key: 'correlator', name: 'Corrélateur', phases: [] },
  { key: 'reporter', name: 'Rapporteur', phases: ['reporting'] },
]

export const UNAVAILABLE_VALUE_LABEL = 'Non communiqué'
export const PENDING_AGENT_LABEL = 'En attente'
export const PAUSE_UNAVAILABLE_NOTE = 'Mise en pause indisponible dans cette version de la console'
export const CANCEL_UNAVAILABLE_NOTE =
  'Commande d’annulation indisponible dans cette version côté serveur'
export const AGENT_RETRY_UNAVAILABLE_NOTE = 'Relance unitaire d’agent indisponible côté serveur'
export const ACTIVITY_LOG_NOTE = 'Événements horodatés UTC issus des phases de session'

const PHASE_DISPLAY_LABELS: Readonly<Record<string, string>> = {
  triage: 'Triage',
  gate_h1: 'Porte H1',
  waiting_h1: 'Attente H1',
  gate_h2: 'Porte H2',
  waiting_h2: 'Attente H2',
  gate_h3: 'Porte H3',
  waiting_h3: 'Attente H3',
  pseudonymization: 'Pseudonymisation H3',
}

/** Retourne les détails d'attente humaine si la session est en pause sur une porte H1/H2/H3. */
export function resolveGatePauseInfo(
  run: InvestigationRunOut | null,
  caseId: string,
): GatePauseInfo | null {
  if (!run || run.status !== 'paused') return null
  const phase = String(run.current_phase)
  if (phase === 'waiting_h1' || phase === 'gate_h1') {
    return {
      gate: 'H1',
      label: 'Aller à l’étape Plan H1',
      routePath: `/cases/${caseId}/plan`,
      reason:
        run.pause_reason ??
        'En attente de validation du plan d’investigation à la porte humaine H1.',
    }
  }
  if (phase === 'waiting_h2' || phase === 'gate_h2') {
    return {
      gate: 'H2',
      label: 'Aller à la Revue H2/H3',
      routePath: `/cases/${caseId}/review`,
      reason:
        run.pause_reason ??
        'En attente de validation des constats à la porte humaine H2.',
    }
  }
  if (phase === 'waiting_h3' || phase === 'gate_h3') {
    return {
      gate: 'H3',
      label: 'Aller à la Revue H2/H3',
      routePath: `/cases/${caseId}/review`,
      reason:
        run.pause_reason ??
        'En attente d’autorisation d’envoi externe à la porte de confidentialité H3.',
    }
  }
  return null
}

/** Statuts de session affichés par la console, sans altérer le code brut du contrat. */
export function formatRunStatus(status: string | undefined | null): RunStatusDisplayInfo {
  switch (status) {
    case 'pending':
      return { label: 'EN ATTENTE', isKnown: true, isTerminal: false, isRealigned: false }
    case 'running':
      return { label: 'EN COURS', isKnown: true, isTerminal: false, isRealigned: false }
    case 'paused':
      return { label: 'EN PAUSE', isKnown: true, isTerminal: false, isRealigned: false }
    case 'completed':
      return { label: 'TERMINÉ', isKnown: true, isTerminal: true, isRealigned: false }
    case 'failed':
      return { label: 'ÉCHEC', isKnown: true, isTerminal: true, isRealigned: false }
    case 'canceled':
      return { label: 'ANNULÉ', isKnown: false, isTerminal: true, isRealigned: true }
    default: {
      const fallback = formatInvestigationStatus(status)
      return { ...fallback, isRealigned: true }
    }
  }
}

/** Statuts de phase du contrat (`PhaseStatus`), avec la règle de robustesse F4.3. */
export function formatPhaseStatus(status: string | undefined | null): PhaseStatusDisplayInfo {
  switch (status) {
    case 'pending':
      return { label: 'EN ATTENTE', isKnown: true, isFailed: false }
    case 'active':
      return { label: 'EN COURS', isKnown: true, isFailed: false }
    case 'completed':
      return { label: 'TERMINÉ', isKnown: true, isFailed: false }
    case 'failed':
      return { label: 'ÉCHEC', isKnown: true, isFailed: true }
    default:
      return {
        label: `État inconnu (${status ?? 'non fourni'})`,
        isKnown: false,
        isFailed: false,
      }
  }
}

export function hasFailedPhase(run: InvestigationRunOut | null): boolean {
  return Boolean(run?.phases?.some((phase) => phase.status === 'failed'))
}

/** Décide de l'état d'affichage sans jamais inventer de statut côté client. */
export function resolveRunViewState(run: InvestigationRunOut): RunViewState {
  switch (run.status as string) {
    case 'pending':
      return 'waiting'
    case 'running':
      return hasFailedPhase(run) ? 'partialFailure' : 'running'
    case 'paused':
      return 'paused'
    case 'completed':
      return 'completed'
    case 'failed':
      return 'failed'
    case 'canceled':
      return 'canceled'
    default:
      return 'unknown'
  }
}

function agentNameForPhase(phaseName: string): string {
  const fromAgent = AGENT_PHASES.find((agent) => agent.phases.includes(phaseName))?.name
  if (fromAgent) return fromAgent
  return PHASE_DISPLAY_LABELS[phaseName] ?? phaseName
}

function formatDurationMs(diffMs: number, isCompleted: boolean): string {
  if (diffMs < 1000) {
    return isCompleted ? (diffMs > 0 ? `${diffMs} ms` : '< 1 s') : '0 s'
  }
  const seconds = Math.floor(diffMs / 1000)
  if (seconds < 60) return `${seconds} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

function computeElapsed(phase: PhaseOut, fallbackTimestamp: string): string {
  if (typeof phase.duration_ms === 'number' && phase.duration_ms >= 0) {
    return formatDurationMs(phase.duration_ms, phase.completed_at !== null && phase.completed_at !== undefined)
  }
  const startedAt = Date.parse(phase.started_at)
  const endedAt = Date.parse(phase.completed_at ?? fallbackTimestamp)
  if (Number.isNaN(startedAt) || Number.isNaN(endedAt) || endedAt < startedAt) {
    return UNAVAILABLE_VALUE_LABEL
  }

  return formatDurationMs(endedAt - startedAt, Boolean(phase.completed_at))
}

/**
 * Cartes d'agents dérivées des phases et télémétries contractuelles.
 */
export function deriveAgentCards(run: InvestigationRunOut | null): readonly AgentCardData[] {
  const phases = run?.phases ?? []

  return AGENT_PHASES.map((agent) => {
    const matching = phases.filter((candidate) => agent.phases.includes(candidate.phase_name))
    const phase = matching[matching.length - 1]
    if (!phase) {
      return {
        key: agent.key,
        name: agent.name,
        statusLabel: PENDING_AGENT_LABEL,
        isFailed: false,
        hasPartialErrors: false,
        isRealigned: true,
        elapsedLabel: UNAVAILABLE_VALUE_LABEL,
        progressPercent: null,
        progressLabel: UNAVAILABLE_VALUE_LABEL,
        lastMessageLabel: UNAVAILABLE_VALUE_LABEL,
        diagnosticLabel: UNAVAILABLE_VALUE_LABEL,
      }
    }

    const status = formatPhaseStatus(phase.status)
    const rawProgress = phase.progress
    const progressPercent =
      typeof rawProgress === 'number' && Number.isFinite(rawProgress)
        ? Math.max(0, Math.min(100, Math.round(rawProgress)))
        : null
    const errorMsg = phase.error_message?.trim()
    const lastMsg = phase.last_message?.trim()
    const hasPartialErrors = Boolean(
      !status.isFailed &&
        (errorMsg || (agent.key === 'executor' && (run?.error_count ?? 0) > 0)),
    )

    return {
      key: agent.key,
      name: agent.name,
      statusLabel: status.label,
      isFailed: status.isFailed,
      hasPartialErrors,
      isRealigned: false,
      elapsedLabel: computeElapsed(phase, run?.updated_at ?? ''),
      progressPercent,
      progressLabel:
        progressPercent !== null ? `${progressPercent} %` : UNAVAILABLE_VALUE_LABEL,
      lastMessageLabel: lastMsg ? lastMsg : UNAVAILABLE_VALUE_LABEL,
      diagnosticLabel: errorMsg
        ? errorMsg
        : hasPartialErrors
          ? `${run?.error_count ?? 1} erreur(s) technique(s) détectée(s) lors de l’exécution.`
          : UNAVAILABLE_VALUE_LABEL,
    }
  })
}

/** Cartes affichées en attente de prise en charge. */
export function waitingAgentCards(): readonly AgentCardData[] {
  return AGENT_PHASES.map((agent) => ({
    key: agent.key,
    name: agent.name,
    statusLabel: 'EN ATTENTE',
    isFailed: false,
    hasPartialErrors: false,
    isRealigned: true,
    elapsedLabel: UNAVAILABLE_VALUE_LABEL,
    progressPercent: null,
    progressLabel: UNAVAILABLE_VALUE_LABEL,
    lastMessageLabel: UNAVAILABLE_VALUE_LABEL,
    diagnosticLabel: UNAVAILABLE_VALUE_LABEL,
  }))
}

/** Entrées de journal triées du plus récent au plus ancien à partir des horodatages UTC. */
export function deriveActivityEntries(run: InvestigationRunOut | null): readonly ActivityEntry[] {
  const entries: ActivityEntry[] = []
  for (const phase of run?.phases ?? []) {
    const agentName = agentNameForPhase(phase.phase_name)
    entries.push({
      id: `${phase.id}:started`,
      timestamp: phase.started_at,
      agentName,
      eventLabel: phase.last_message ? `Démarrage — ${phase.last_message}` : 'Démarrage',
    })
    if (phase.completed_at) {
      entries.push({
        id: `${phase.id}:completed`,
        timestamp: phase.completed_at,
        agentName,
        eventLabel: phase.status === 'failed' ? 'Échec' : 'Fin',
      })
    }
  }
  return entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp))
}

/** Restitution UTC explicite : le code ISO du contrat n'est jamais réinterprété en local. */
export function formatUtcTimestamp(timestamp: string): string {
  const parsed = Date.parse(timestamp)
  const utc = Number.isNaN(parsed) ? timestamp : new Date(parsed).toISOString()
  return `${utc} (UTC)`
}
