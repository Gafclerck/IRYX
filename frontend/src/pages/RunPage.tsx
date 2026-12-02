import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Ban, LoaderCircle, Pause, Play } from 'lucide-react'
import { AgentBadge } from '../components/common/AgentBadge'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import { useSessionUser } from '../features/auth/hooks/useSessionUser'
import {
  PAUSE_UNAVAILABLE_NOTE,
  formatUtcTimestamp,
  resolveGatePauseInfo,
  waitingAgentCards,
} from '../features/run/constants'
import { useRunControls, useRunSupervision } from '../features/run'
import {
  ActivityLog,
  AgentCard,
  RunCancelDialog,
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

/**
 * Console de supervision temps réel de l'orchestration des agents IA (Story 13.3 / F4.3).
 * Route : /cases/:caseId/run (dans CaseShellLayout).
 */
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
  const { outcome, isSubmitting, resume, confirmCancel, reset: resetControls } = controls
  const [isCancelDialogOpen, setCancelDialogOpen] = useState(false)

  const runId = run?.id ?? ''
  useEffect(() => {
    setCancelDialogOpen(false)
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
  const canCancel = controlsAvailable

  const displayedCards = useMemo(
    () => (state === 'waiting' && !run ? waitingAgentCards() : agentCards),
    [agentCards, run, state],
  )

  const handleConfirmCancel = useCallback(async () => {
    await confirmCancel()
    setCancelDialogOpen(false)
  }, [confirmCancel])

  return (
    <div className="mx-auto max-w-6xl space-y-6" data-testid="run-page">
      <div className="border-b border-subtle pb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block text-small font-semibold uppercase tracking-wider text-secondary">
              Étape 4 — Exécution orchestrée
            </span>
            <h1 className="font-display text-h1 text-primary">Console d’exécution des agents</h1>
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
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-body text-secondary">
          <p>Supervision temps réel par scrutation des phases et agents spécialisés.</p>
          {lastUpdatedAt && (
            <p className="font-mono text-small text-secondary" data-testid="run-last-updated-at">
              Dernière mise à jour : {formatUtcTimestamp(lastUpdatedAt)}
            </p>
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
          État inconnu reçu du serveur : {statusLabel}. Les commandes sont désactivées.
        </div>
      )}

      {controlsAvailable && (
        <section
          className="space-y-3 rounded-lg border border-subtle bg-surface p-4"
          aria-labelledby="run-controls-heading"
          data-testid="run-control-actions"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="run-controls-heading"
                className="font-display text-body-strong uppercase tracking-wide text-primary"
              >
                Commandes de session
              </h2>
              <p className="mt-1 text-small text-secondary">{PAUSE_UNAVAILABLE_NOTE}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled
                title={PAUSE_UNAVAILABLE_NOTE}
                data-testid="run-pause-button"
              >
                <Pause className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Suspendre (Indisponible)</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => void resume()}
                disabled={!canResume}
                title={
                  gatePause
                    ? gatePause.reason
                    : canResume
                      ? undefined
                      : 'Reprise disponible uniquement en pause'
                }
                data-testid="run-resume-button"
              >
                <Play className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{isSubmitting ? 'Reprise en cours...' : 'Reprendre'}</span>
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setCancelDialogOpen(true)}
                disabled={!canCancel}
                data-testid="run-cancel-button"
              >
                <Ban className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>Annuler la session</span>
              </Button>
            </div>
          </div>
          {outcome.kind !== 'idle' && (
            <p
              className="text-small text-primary-text"
              role="status"
              data-testid="run-control-outcome"
            >
              {outcome.message}
            </p>
          )}
        </section>
      )}

      {showConsole && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="space-y-4" aria-labelledby="run-agents-heading">
            <div>
              <h2
                id="run-agents-heading"
                className="font-display text-body-strong uppercase tracking-wide text-primary"
              >
                Agents spécialisés
              </h2>
              <p className="mt-1 text-small text-secondary">
                États dérivés des phases d’orchestration
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2" data-testid="run-agent-grid">
              {displayedCards.map((agent) => (
                <AgentCard key={agent.key} agent={agent} />
              ))}
            </div>
          </section>
          <ActivityLog entries={activityEntries} />
        </div>
      )}

      {isCancelDialogOpen && (
        <RunCancelDialog
          isSubmitting={isSubmitting}
          onCancel={() => setCancelDialogOpen(false)}
          onConfirm={() => void handleConfirmCancel()}
        />
      )}
    </div>
  )
}
