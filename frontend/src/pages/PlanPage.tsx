import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Ban, CheckCircle2, LoaderCircle } from 'lucide-react'
import { queryKeys } from '../app/queryKeys'
import { AgentBadge } from '../components/common/AgentBadge'
import { HumanGateBanner } from '../components/common/HumanGateBanner'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import { useSessionUser } from '../features/auth/hooks/useSessionUser'
import { useLaunchInvestigation } from '../features/evidence/hooks/useLaunchInvestigation'
import { usePlan } from '../features/plan/hooks/usePlan'
import { useH1Decision } from '../features/plan/hooks/useH1Decision'
import {
  PlanConflictView,
  PlanDecisionDialog,
  PlanDecisionErrorView,
  PlanEmptyState,
  PlanErrorState,
  PlanForbiddenState,
  PlanLoadingSkeleton,
  PlanNetworkCutoffState,
  PlanNotStartedState,
  PlanPlanningState,
  PlanReplanificationView,
  PlanStepList,
  PlanValidatedView,
  type PlanDecisionDialogKind,
} from '../features/plan/components'
import type { H1DecisionRequest } from '../features/plan/types'

interface PendingDecision {
  readonly kind: PlanDecisionDialogKind
  readonly payload: H1DecisionRequest
}

function kindFromDecision(decision: H1DecisionRequest['decision']): PlanDecisionDialogKind {
  return decision === 'reject' ? 'reject' : decision === 'modify' ? 'modify' : 'approve'
}

/**
 * Revue du plan et arbitrage formel de la porte H1 (Story 13.2 / F4.1–F4.2).
 * Route : /cases/:caseId/plan (dans CaseShellLayout).
 */
export function PlanPage() {
  const { caseId } = useParams<{ caseId: string }>()
  const navigate = useNavigate()
  const shell = useCaseShellContext()
  const safeCaseId = shell?.caseId ?? caseId ?? ''
  const sessionUser = useSessionUser()
  const isViewer = shell?.isReadOnly ?? sessionUser?.role?.toUpperCase() === 'VIEWER'

  const queryClient = useQueryClient()
  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const caseData = shell?.caseData ?? standaloneDetail.data
  const isCaseLoading = shell ? false : standaloneDetail.isLoading
  const caseError = shell ? null : standaloneDetail.error
  const caseForbidden = caseError?.status === 403

  const [removedStepIds, setRemovedStepIds] = useState<readonly number[]>([])
  const [pendingDecision, setPendingDecision] = useState<PendingDecision | null>(null)
  const [isReplanning, setIsReplanning] = useState(false)

  const {
    state,
    plan,
    run,
    statusLabel,
    errorMessage,
    isFetching,
    isNetworkCutoff,
    refetch,
    retryConnection,
  } = usePlan({
    caseId: safeCaseId,
    enabled: Boolean(safeCaseId && !isCaseLoading && !caseForbidden),
    forcePolling: isReplanning,
  })

  const {
    launch: launchInvestigationRun,
    isLaunching: isLaunchingAnalysis,
    isError: isLaunchError,
    error: launchError,
    reset: resetLaunchError,
  } = useLaunchInvestigation({
    caseId: safeCaseId,
    onSuccess: () => {
      refetch()
    },
  })

  const handleLaunchFromPlan = useCallback(() => {
    resetLaunchError()
    void launchInvestigationRun().catch(() => {
      // Erreur exposée dans launchError
    })
  }, [launchInvestigationRun, resetLaunchError])

  const decision = useH1Decision({ caseId: safeCaseId, runId: run?.id ?? '' })
  const { outcome, isSubmitting, reset: resetDecision } = decision

  const planFingerprint = useMemo(() => {
    if (!plan) return null
    return JSON.stringify({ summary: plan.summary, stepIds: plan.steps.map((s) => s.step_id) })
  }, [plan])

  const prevCaseIdRef = useRef(safeCaseId)
  const lastNonNullFingerprintRef = useRef<string | null>(planFingerprint)
  const sawReplanPendingRef = useRef(false)

  useEffect(() => {
    setIsReplanning(outcome.kind === 'refused')
    if (outcome.kind !== 'refused') {
      sawReplanPendingRef.current = false
    }
  }, [outcome.kind])

  useEffect(() => {
    if (outcome.kind === 'refused' && (state === 'planning' || plan === null)) {
      sawReplanPendingRef.current = true
    }
  }, [outcome.kind, plan, state])

  // Réinitialise l'état local au changement de dossier ou à l'arrivée d'un nouveau plan serveur.
  useEffect(() => {
    if (prevCaseIdRef.current !== safeCaseId) {
      prevCaseIdRef.current = safeCaseId
      lastNonNullFingerprintRef.current = planFingerprint
      sawReplanPendingRef.current = false
      setRemovedStepIds([])
      setPendingDecision(null)
      setIsReplanning(false)
      resetDecision()
      return
    }

    if (planFingerprint !== null) {
      const fingerprintChanged =
        lastNonNullFingerprintRef.current !== null &&
        lastNonNullFingerprintRef.current !== planFingerprint
      const replanCompleted = outcome.kind === 'refused' && sawReplanPendingRef.current && state === 'ready'

      if (fingerprintChanged || replanCompleted) {
        setRemovedStepIds([])
        setPendingDecision(null)
        setIsReplanning(false)
        sawReplanPendingRef.current = false
        resetDecision()
      }
      lastNonNullFingerprintRef.current = planFingerprint
    }
  }, [outcome.kind, planFingerprint, resetDecision, safeCaseId, state])

  // Synchronise le badge de la barre latérale lorsque la session évolue.
  const runSignature = run ? `${run.id}:${run.status}:${run.current_phase}` : ''
  useEffect(() => {
    if (!safeCaseId || !runSignature) return
    void queryClient.invalidateQueries({ queryKey: queryKeys.run.latest(safeCaseId) })
  }, [queryClient, runSignature, safeCaseId])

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
  const isValidated = state === 'validated' || outcome.kind === 'validated'
  const isRefused = outcome.kind === 'refused'
  const isConflict = outcome.kind === 'conflict'

  const actionsVisible =
    state === 'ready' &&
    !isForbidden &&
    !isNetworkCutoff &&
    !isViewer &&
    !isValidated &&
    !isRefused &&
    !isConflict &&
    plan !== null
  const actionsEnabled = actionsVisible && !isSubmitting

  const retainedSteps = useMemo(
    () => (plan?.steps ?? []).filter((step) => !removedStepIds.includes(step.step_id)),
    [plan, removedStepIds],
  )
  const canValidate = actionsEnabled && retainedSteps.length > 0

  const openDialog = useCallback(
    (kind: PlanDecisionDialogKind) => {
      if (!canValidate && kind !== 'reject') return
      if (!actionsVisible) return

      let payload: H1DecisionRequest
      if (kind === 'approve') {
        payload =
          removedStepIds.length > 0
            ? {
                decision: 'modify',
                modified_plan: { ...plan!, steps: [...retainedSteps] },
                feedback: null,
                return_to_planner: false,
              }
            : { decision: 'approve', feedback: null, return_to_planner: false }
      } else if (kind === 'modify') {
        payload = {
          decision: 'modify',
          modified_plan: { ...plan!, steps: [...retainedSteps] },
          feedback: null,
          return_to_planner: false,
        }
      } else {
        payload = { decision: 'reject', feedback: '', return_to_planner: true }
      }

      setPendingDecision({ kind, payload })
    },
    [actionsVisible, canValidate, plan, retainedSteps, removedStepIds],
  )

  const handleConfirm = useCallback(
    async (reason?: string) => {
      if (!pendingDecision || isSubmitting) return
      const payload: H1DecisionRequest = {
        ...pendingDecision.payload,
        ...(reason !== undefined ? { feedback: reason } : {}),
      }
      await decision.submit(payload)
      setPendingDecision(null)
    },
    [decision, isSubmitting, pendingDecision],
  )

  const handleRetryDecision = useCallback(() => {
    if (outcome.kind !== 'error') return
    decision.reset()
    setPendingDecision({
      kind: kindFromDecision(outcome.payload.decision),
      payload: outcome.payload,
    })
  }, [decision, outcome])

  const handleRefreshAfterConflict = useCallback(() => {
    decision.reset()
    refetch()
  }, [decision, refetch])

  const removeStep = useCallback(
    (stepId: number) => {
      if (isSubmitting || !actionsVisible) return
      setRemovedStepIds((current) => [...current, stepId])
    },
    [actionsVisible, isSubmitting],
  )

  return (
    <div className="mx-auto max-w-5xl space-y-6" data-testid="plan-page">
      {/* En-tête de l'étape 3 */}
      <div className="border-b border-subtle pb-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block text-small font-semibold uppercase tracking-wider text-secondary">
              Étape 3 — Planification forensique
            </span>
            <h1 className="font-display text-h1 text-primary">Plan d’investigation proposé</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AgentBadge label="IA · Planner" />
            {statusLabel && (
              <Badge variant="outline" data-testid="plan-status-badge">
                {statusLabel}
              </Badge>
            )}
            {isSubmitting && (
              <Badge variant="primary" role="status" data-testid="plan-submitting-badge">
                <LoaderCircle
                  className="h-3.5 w-3.5 animate-spin"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>VALIDATION EN COURS</span>
              </Badge>
            )}
            {isValidated && (
              <Badge variant="success" data-testid="plan-validated-badge">
                <CheckCircle2
                  className="h-3.5 w-3.5 text-success"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Validé</span>
              </Badge>
            )}
            {isRefused && (
              <Badge variant="critical" data-testid="plan-refused-badge">
                <Ban className="h-3.5 w-3.5 text-critical" strokeWidth={1.5} aria-hidden="true" />
                <span>REFUSÉ</span>
              </Badge>
            )}
          </div>
        </div>
        <p className="mt-2 text-body text-secondary">
          Séquence forensique élaborée par le Planner. L’arbitrage de la porte H1 est soumis à
          confirmation explicite.
        </p>
      </div>

      {showSkeleton && <PlanLoadingSkeleton />}

      {isForbidden && <PlanForbiddenState />}

      {!isForbidden && isNetworkCutoff && (
        <PlanNetworkCutoffState onRetryConnection={retryConnection} />
      )}

      {!isForbidden && !isNetworkCutoff && state === 'error' && (
        <PlanErrorState message={errorMessage} onRetry={refetch} />
      )}

      {!isForbidden && state === 'not_started' && (
        <PlanNotStartedState
          caseId={safeCaseId}
          canLaunch={!isViewer && (caseData?.evidence_count ?? 1) > 0}
          isLaunching={isLaunchingAnalysis}
          launchError={
            isLaunchError ? (launchError?.message ?? "Échec du lancement de l'analyse.") : null
          }
          onLaunch={handleLaunchFromPlan}
        />
      )}

      {!isForbidden && state === 'planning' && <PlanPlanningState isFetching={isFetching} />}

      {!isForbidden && state === 'empty' && <PlanEmptyState caseId={safeCaseId} />}

      {!isForbidden && isConflict && outcome.kind === 'conflict' && (
        <PlanConflictView
          status={outcome.status}
          phase={outcome.phase}
          message={outcome.message}
          onRefresh={handleRefreshAfterConflict}
        />
      )}

      {!isForbidden && !isNetworkCutoff && state === 'ready' && outcome.kind === 'error' && (
        <PlanDecisionErrorView message={outcome.message} onRetry={handleRetryDecision} />
      )}

      {!isForbidden && isRefused && <PlanReplanificationView />}

      {!isForbidden && isValidated && <PlanValidatedView caseId={safeCaseId} />}

      {/* Encart Porte H1 (warning) + validation primaire (primary-fill) */}
      {actionsVisible && (
        <div className="space-y-2" data-testid="plan-arbitration-actions">
          <HumanGateBanner
            gate="H1"
            title="Arbitrage de la porte H1"
            description={
              retainedSteps.length > 1
                ? `${retainedSteps.length} étapes retenues soumises à validation humaine.`
                : `${retainedSteps.length} étape retenue soumise à validation humaine.`
            }
            actions={
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => openDialog('approve')}
                  disabled={!canValidate}
                  data-testid="plan-validate-button"
                >
                  Valider et lancer
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => openDialog('reject')}
                  disabled={isSubmitting}
                  data-testid="plan-refuse-button"
                >
                  Refuser le plan
                </Button>
                {removedStepIds.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() => setRemovedStepIds([])}
                    disabled={isSubmitting}
                    data-testid="plan-restore-steps-button"
                  >
                    Restaurer les étapes
                  </Button>
                )}
              </>
            }
          />
          {retainedSteps.length === 0 && (
            <p className="text-small text-warning" data-testid="plan-no-retained-steps">
              Aucune étape retenue. La validation est désactivée.
            </p>
          )}
        </div>
      )}

      {/* Plan prêt ou validé */}
      {!isForbidden && !isRefused && (state === 'ready' || isValidated) && plan && (
        <div className="space-y-6" data-testid="plan-page-content">
          {plan.summary.trim() !== '' && (
            <section
              aria-labelledby="plan-summary-heading"
              className="rounded-lg border border-subtle bg-surface p-4"
            >
              <h2
                id="plan-summary-heading"
                className="text-small font-semibold uppercase tracking-wider text-secondary"
              >
                Synthèse du plan
              </h2>
              <p className="mt-2 text-body text-primary" data-testid="plan-summary">
                {plan.summary}
              </p>
            </section>
          )}
          <PlanStepList
            steps={retainedSteps}
            readOnly={!actionsVisible}
            onRemove={actionsVisible ? removeStep : undefined}
            removeDisabled={isSubmitting}
          />
        </div>
      )}

      {pendingDecision && (
        <PlanDecisionDialog
          kind={pendingDecision.kind}
          stepCount={retainedSteps.length}
          initialReason={pendingDecision.payload.feedback}
          isSubmitting={isSubmitting}
          onCancel={() => setPendingDecision(null)}
          onConfirm={handleConfirm}
        />
      )}
    </div>
  )
}
