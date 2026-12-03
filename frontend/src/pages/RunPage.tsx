import { useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { LoaderCircle, Play } from 'lucide-react'
import { AgentBadge } from '../components/common/AgentBadge'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import { useSessionUser } from '../features/auth/hooks/useSessionUser'
import {
  formatUtcTimestamp,
  resolveGatePauseInfo,
  waitingAgentCards,
} from '../features/run/constants'
import { useRunControls, useRunSupervision } from '../features/run'
import {
  ActivityLog,
  AgentCard,
  RunCanceledState,
  RunCompletedState,
  RunErrorState,
  RunFailedState,
  RunForbiddenState,
  RunLoadingSkeleton,
  RunNetworkCutoffState,
  RunPartialFailureBanner,
  RunPausedState,
  RunWaitingState,
} from '../features/run/components'

export function RunPage() {
  const { caseId } = useParams<{ caseId: string }>()
  const navigate = useNavigate()
  const shell = useCaseShellContext()
  const safeCaseId = shell?.caseId ?? caseId ?? ''
  const sessionUser = useSessionUser()
  const isViewer = shell?.isReadOnly ?? sessionUser?.role?.toUpperCase() === 'VIEWER'

  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const isCaseLoading = shell ? false : standaloneDetail.isLoading
  const caseError = shell ? null : standaloneDetail.error
  const caseForbidden = caseError?.status === 403

  const supervision = useRunSupervision({
    caseId: safeCaseId,
    enabled: Boolean(safeCaseId && !isCaseLoading && !caseForbidden),
  })
  const {
    state,
    run,
    statusLabel,
    errorMessage,
    isFetching,
    isNetworkCutoff,
    lastUpdatedAt,
    agentCards,
    activityEntries,
    refetch,
    retryConnection,
  } = supervision

  const controls = useRunControls({ caseId: safeCaseId, runId: run?.id ?? '', onResumed: refetch })
  const { outcome, isSubmitting, resume, reset: resetControls } = controls

  const runId = run?.id ?? ''
  useEffect(() => {
    resetControls()
  }, [safeCaseId, resetControls, runId])

  useEffect(() => {
    if (!caseForbidden && state !== 'forbidden') return
    const timer = setTimeout(() => {
      navigate('/cases', {
        replace: true,
        state: { forbiddenError: "Vous n'avez pas accès à ce dossier" },
      })
    }, 1200)
    return () => clearTimeout(timer)
  }, [caseForbidden, navigate, state])

  const isForbidden = caseForbidden || state === 'forbidden'
  const showSkeleton = state === 'loading' && isCaseLoading
  const showConsole = !isForbidden && !isNetworkCutoff && state !== 'error' && state !== 'loading'
  const controlsAvailable =
    Boolean(run) && showConsole && !isViewer && state !== 'unknown' && !isSubmitting
  const gatePause = run?.status === 'paused' ? resolveGatePauseInfo(run, safeCaseId) : null
  const canResume = controlsAvailable && state === 'paused' && !gatePause

  const displayedCards = useMemo(
    () => (state === 'waiting' && !run ? waitingAgentCards() : agentCards),
    [agentCards, run, state],
  )

  return (
    <div className="mx-auto max-w-6xl space-y-8" data-testid="run-page">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <div className="space-y-1">
          <h1 className="font-display text-h1 text-primary">Exécution des agents</h1>
          {lastUpdatedAt && (
            <p className="font-mono text-small text-secondary" data-testid="run-last-updated-at">
              Mis à jour : {formatUtcTimestamp(lastUpdatedAt)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AgentBadge label="Orchestration IA" />
          {statusLabel && (
            <Badge
              variant={
                state === 'completed' ? 'success' : state === 'failed' ? 'critical' : 'outline'
              }
              data-testid="run-status-badge"
            >
              {statusLabel}
            </Badge>
          )}
          {isFetching && !isForbidden && (
            <Badge variant="agent" role="status" data-testid="run-fetching-badge">
              <LoaderCircle
                className="h-3.5 w-3.5 animate-spin text-agent"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>SCRUTATION EN COURS</span>
            </Badge>
          )}
        </div>
      </div>

      {showSkeleton && <RunLoadingSkeleton />}
      {isForbidden && <RunForbiddenState />}
      {!isForbidden && isNetworkCutoff && (
        <RunNetworkCutoffState onRetryConnection={retryConnection} />
      )}
      {!isForbidden && !isNetworkCutoff && state === 'error' && (
        <RunErrorState message={errorMessage} onRetry={refetch} />
      )}
      {!isForbidden && !isNetworkCutoff && state === 'waiting' && (
        <RunWaitingState isFetching={isFetching} />
      )}
      {!isForbidden && !isNetworkCutoff && state === 'paused' && (
        <RunPausedState reason={run?.pause_reason} gatePause={gatePause} />
      )}
      {!isForbidden &&
        !isNetworkCutoff &&
        (run?.error_count ?? 0) > 0 &&
        state !== 'partialFailure' &&
        state !== 'failed' && <RunPartialFailureBanner />}
      {!isForbidden && !isNetworkCutoff && state === 'partialFailure' && (
        <RunPartialFailureBanner />
      )}
      {!isForbidden && !isNetworkCutoff && state === 'completed' && (
        <RunCompletedState caseId={safeCaseId} />
      )}
      {!isForbidden && !isNetworkCutoff && state === 'canceled' && <RunCanceledState />}
      {!isForbidden && !isNetworkCutoff && state === 'failed' && <RunFailedState />}
      {!isForbidden && !isNetworkCutoff && state === 'unknown' && (
        <div
          className="rounded-lg border border-warning/60 bg-surface p-4 text-small text-primary"
          role="status"
          data-testid="run-unknown-state"
        >
          État inconnu reçu du serveur : {statusLabel}.
        </div>
      )}

      {(canResume || outcome.kind !== 'idle') && (
        <section
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-subtle bg-surface p-4"
          aria-labelledby="run-controls-heading"
          data-testid="run-control-actions"
        >
          <div>
            <h2
              id="run-controls-heading"
              className="font-display text-body-strong uppercase tracking-wide text-primary"
            >
              Session en pause
            </h2>
            {outcome.kind !== 'idle' && (
              <p
                className="mt-1 text-small text-primary-text"
                role="status"
                data-testid="run-control-outcome"
              >
                {outcome.message}
              </p>
            )}
          </div>
          {canResume && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => void resume()}
              disabled={isSubmitting}
              data-testid="run-resume-button"
            >
              <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              <span>{isSubmitting ? 'Reprise...' : 'Reprendre'}</span>
            </Button>
          )}
        </section>
      )}

      {showConsole && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="space-y-4" aria-labelledby="run-agents-heading">
            <h2
              id="run-agents-heading"
              className="font-display text-body-strong uppercase tracking-wide text-primary"
            >
              Agents spécialisés
            </h2>
            <div className="grid gap-4 sm:grid-cols-2" data-testid="run-agent-grid">
              {displayedCards.map((agent) => (
                <AgentCard key={agent.key} agent={agent} />
              ))}
            </div>
          </section>
          <ActivityLog entries={activityEntries} />
        </div>
      )}
    </div>
  )
}
