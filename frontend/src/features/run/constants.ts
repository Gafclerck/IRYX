import { formatInvestigationStatus } from '../plan/constants'
import type {
  ActivityEntry,
  AgentCardData,
  AgentKey,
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
export const AGENT_RETRY_UNAVAILABLE_NOTE =
  'Relance unitaire d’agent indisponible côté serveur'
export const ACTIVITY_LOG_NOTE = 'Événements horodatés UTC issus des phases de session'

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
  return AGENT_PHASES.find((agent) => agent.phases.includes(phaseName))?.name ?? phaseName
}

function computeElapsed(phase: PhaseOut, fallbackTimestamp: string): string {
  const startedAt = Date.parse(phase.started_at)
  const endedAt = Date.parse(phase.completed_at ?? fallbackTimestamp)
  if (Number.isNaN(startedAt) || Number.isNaN(endedAt) || endedAt < startedAt) {
    return UNAVAILABLE_VALUE_LABEL
  }

  const seconds = Math.floor((endedAt - startedAt) / 1000)
  if (seconds < 60) return `${seconds} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

/**
 * Cartes d'agents dérivées des phases présentes dans le contrat.
 */
export function deriveAgentCards(run: InvestigationRunOut | null): readonly AgentCardData[] {
  const phases = run?.phases ?? []

  return AGENT_PHASES.map((agent) => {
    const phase = phases.find((candidate) => agent.phases.includes(candidate.phase_name))
    if (!phase) {
      return {
        key: agent.key,
        name: agent.name,
        statusLabel: PENDING_AGENT_LABEL,
        isFailed: false,
        isRealigned: true,
        elapsedLabel: UNAVAILABLE_VALUE_LABEL,
        progressLabel: UNAVAILABLE_VALUE_LABEL,
        lastMessageLabel: UNAVAILABLE_VALUE_LABEL,
        diagnosticLabel: UNAVAILABLE_VALUE_LABEL,
      }
    }

    const status = formatPhaseStatus(phase.status)
    return {
      key: agent.key,
      name: agent.name,
      statusLabel: status.label,
      isFailed: status.isFailed,
      isRealigned: false,
      elapsedLabel: computeElapsed(phase, run?.updated_at ?? ''),
      progressLabel: UNAVAILABLE_VALUE_LABEL,
      lastMessageLabel: UNAVAILABLE_VALUE_LABEL,
      diagnosticLabel: UNAVAILABLE_VALUE_LABEL,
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
    isRealigned: true,
    elapsedLabel: UNAVAILABLE_VALUE_LABEL,
    progressLabel: UNAVAILABLE_VALUE_LABEL,
    lastMessageLabel: UNAVAILABLE_VALUE_LABEL,
    diagnosticLabel: UNAVAILABLE_VALUE_LABEL,
  }))
}

/** Entrées de journal construites uniquement à partir des horodatages contractuels. */
export function deriveActivityEntries(run: InvestigationRunOut | null): readonly ActivityEntry[] {
  const entries: ActivityEntry[] = []
  for (const phase of run?.phases ?? []) {
    const agentName = agentNameForPhase(phase.phase_name)
    entries.push({
      id: `${phase.id}:started`,
      timestamp: phase.started_at,
      agentName,
      eventLabel: 'Démarrage',
    })
    if (phase.completed_at) {
      entries.push({
        id: `${phase.id}:completed`,
        timestamp: phase.completed_at,
        agentName,
        eventLabel: 'Fin',
      })
    }
  }
  return entries.sort((a, b) => a.timestamp.localeCompare(b.timestamp))
}

/** Restitution UTC explicite : le code ISO du contrat n'est jamais réinterprété en local. */
export function formatUtcTimestamp(timestamp: string): string {
  const parsed = Date.parse(timestamp)
  const utc = Number.isNaN(parsed) ? timestamp : new Date(parsed).toISOString()
  return `${utc} (UTC)`
}
