import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { AlertTriangle, X, Ban, Play, Loader2 } from 'lucide-react'
import { useCaseShellContext } from '../components/layout/case-shell-context'
import { Button } from '../components/ui/Button'
import { ErrorState } from '../components/feedback/StateView'
import { useCaseDetail } from '../features/cases/hooks/useCaseDetail'
import { useSessionUser } from '../features/auth/hooks/useSessionUser'
import {
  EvidenceDropZone,
  EvidenceUploadList,
  EvidenceTable,
  EvidenceDetailDrawer,
  useEvidenceUpload,
  useEvidence,
  useLaunchInvestigation,
} from '../features/evidence'

/**
 * Page d'acquisition et de téléversement de preuves avec progression en streaming.
 * Route : /cases/:caseId/evidence (dans CaseShellLayout).
 */
export function EvidencePage() {
  const { caseId, evidenceId } = useParams<{ caseId: string; evidenceId?: string }>()
  const navigate = useNavigate()
  const shell = useCaseShellContext()
  const sessionUser = useSessionUser()
  const [accessDeniedToast, setAccessDeniedToast] = useState<string | null>(null)

  const safeCaseId = shell?.caseId ?? caseId ?? ''
  const standaloneDetail = useCaseDetail(safeCaseId, { enabled: !shell })
  const caseData = shell?.caseData ?? standaloneDetail.data

  const {
    uploadItems,
    rejectedFiles,
    addFiles,
    cancelUpload,
    retryUpload,
    dismissRejectedFile,
    clearRejectedFiles,
  } = useEvidenceUpload({ caseId: safeCaseId })

  const {
    evidences,
    total: evidenceTotal,
    isLoading: isEvidenceLoading,
    isFetching: isEvidenceFetching,
    isError: isEvidenceError,
    error: evidenceError,
    isForbidden: isEvidenceForbidden,
    isNetworkCutoff,
    hasIntegrityEvidence,
    refetch: refetchEvidences,
    retryConnection,
  } = useEvidence({
    caseId: safeCaseId,
    enabled: Boolean(safeCaseId),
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
      navigate(`/cases/${safeCaseId}/plan`)
    },
  })

  const handleLaunchAnalysis = async () => {
    resetLaunchError()
    try {
      await launchInvestigationRun()
    } catch {
      // L'erreur est exposée dans launchError et affichée sans perte de contexte.
    }
  }

  const prevCaseIdRef = useRef(safeCaseId)
  const prevSuccessCountRef = useRef(0)
  const currentSuccessCount = uploadItems.filter((item) => item.status === 'success').length

  useEffect(() => {
    if (prevCaseIdRef.current !== safeCaseId) {
      prevCaseIdRef.current = safeCaseId
      prevSuccessCountRef.current = 0
    }
  }, [safeCaseId])

  useEffect(() => {
    if (currentSuccessCount > prevSuccessCountRef.current) {
      refetchEvidences()
      prevSuccessCountRef.current = currentSuccessCount
    }
  }, [currentSuccessCount, refetchEvidences])

  const isReadOnly =
    shell?.isReadOnly ??
    (sessionUser?.role === 'viewer' ||
      Boolean(
        caseData?.members &&
        sessionUser?.userName &&
        caseData.members.some(
          (m) =>
            (m.email === sessionUser.userName || m.name === sessionUser.userName) &&
            m.role === 'viewer',
        ),
      ))

  // Identifiant de la ligne à re-focaliser après fermeture du tiroir d'inspection (Story F3.3)
  const pendingFocusEvidenceIdRef = useRef<string | null>(null)

  // Restauration du focus sur la ligne d'origine une fois l'URL revenue à la liste
  useEffect(() => {
    if (evidenceId || !pendingFocusEvidenceIdRef.current) return

    const focusTargetId = pendingFocusEvidenceIdRef.current
    pendingFocusEvidenceIdRef.current = null
    const timer = setTimeout(() => {
      document.getElementById(`evidence-row-${focusTargetId}`)?.focus()
    }, 0)
    return () => clearTimeout(timer)
  }, [evidenceId])

  // Fermeture du tiroir d'inspection : retour à la liste et restauration du focus sur la ligne d'origine
  const handleCloseDrawer = () => {
    if (evidenceId) {
      pendingFocusEvidenceIdRef.current = evidenceId
    }
    navigate(`/cases/${safeCaseId}/evidence`)
  }

  // Accès refusé (403) sur la consultation unitaire d'une preuve via URL directe (Story F3.3)
  const handleDrawerForbidden = () => {
    setAccessDeniedToast("Accès refusé. Vous n'avez pas accès aux détails de cette preuve.")
    navigate(`/cases/${safeCaseId}/evidence`, { replace: true })
  }

  // Disparition automatique de la notification d'accès refusé
  useEffect(() => {
    if (!accessDeniedToast) return
    const timer = setTimeout(() => setAccessDeniedToast(null), 6000)
    return () => clearTimeout(timer)
  }, [accessDeniedToast])

  const handleOpenEvidence = (selectedEvidenceId: string) => {
    navigate(`/cases/${safeCaseId}/evidence/${selectedEvidenceId}`)
  }

  const canLaunchAnalysis =
    hasIntegrityEvidence &&
    !isLaunchingAnalysis &&
    !isEvidenceLoading &&
    !isEvidenceForbidden &&
    !isEvidenceError

  return (
    <div className="mx-auto max-w-5xl space-y-8" data-testid="evidence-page">
      {/* En-tête avec action principale immédiatement visible en haut de page */}
      <div className="flex flex-col gap-4 border-b border-subtle pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-h1 text-primary">Preuves</h1>
        </div>

        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
          {!isEvidenceLoading && !isEvidenceForbidden && !isEvidenceError && (
            <div className="text-small text-secondary">
              {!hasIntegrityEvidence ? (
                <p className="text-secondary" data-testid="analysis-disabled-help">
                  Requiert au moins une preuve intègre.
                </p>
              ) : (
                <p className="font-medium text-primary-text">Prêt pour l’analyse.</p>
              )}
            </div>
          )}

          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => {
              void handleLaunchAnalysis()
            }}
            disabled={!canLaunchAnalysis}
            title={
              hasIntegrityEvidence
                ? 'Engager l’analyse forensique vers l’étape 3 Plan'
                : 'Le lancement de l’analyse requiert au moins une preuve scellée et confirmée intègre.'
            }
            aria-disabled={!canLaunchAnalysis}
            data-testid="launch-analysis-btn"
          >
            {isLaunchingAnalysis ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 fill-current" strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{isLaunchingAnalysis ? 'Lancement en cours...' : 'Lancer l’analyse'}</span>
          </Button>
        </div>
      </div>

      <div className="space-y-6">
        {/* Erreur éventuelle lors du lancement de l'investigation */}
        {isLaunchError && (
          <ErrorState
            data-testid="launch-analysis-error"
            title="Échec du lancement de l’analyse"
            message={launchError?.message ?? "Échec du lancement de l'analyse."}
          />
        )}
        {/* Alerte sur les formats rejetés immédiatement sans émission réseau */}
        {rejectedFiles.length > 0 && (
          <div
            role="alert"
            className="space-y-2 rounded-lg border border-warning/60 bg-surface p-4 text-primary"
            data-testid="evidence-rejected-banner"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="h-4 w-4 text-warning"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <h4 className="text-small font-bold uppercase tracking-wider text-primary">
                  Fichier(s) refusé(s) à l’ingestion ({rejectedFiles.length})
                </h4>
              </div>
              <button
                type="button"
                onClick={clearRejectedFiles}
                className="rounded-sm p-1 text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text"
                aria-label="Fermer l'alerte des fichiers refusés"
              >
                <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
            <ul className="list-inside list-disc space-y-1 text-small text-secondary">
              {rejectedFiles.map((rf, idx) => (
                <li key={`${rf.name}-${idx}`} className="flex items-start justify-between gap-2">
                  <span>{rf.reason}</span>
                  <button
                    type="button"
                    onClick={() => dismissRejectedFile(idx)}
                    className="ml-2 text-secondary hover:text-primary"
                    aria-label={`Ignorer le rejet de ${rf.name}`}
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Zone de glisser-déposer de preuves */}
        <section aria-labelledby="dropzone-heading" className="space-y-2">
          <h2 id="dropzone-heading" className="sr-only">
            Zone de dépôt des preuves
          </h2>
          <EvidenceDropZone
            onFilesSelected={addFiles}
            disabled={isReadOnly}
            readOnlyMessage="Vous disposez d'un accès en lecture seule à ce dossier. Le dépôt de preuves est désactivé."
          />
        </section>

        {/* Suivi des transferts de la session avec progression */}
        <section aria-labelledby="upload-list-heading" className="space-y-2">
          <h2 id="upload-list-heading" className="sr-only">
            Suivi des preuves téléversées
          </h2>
          <EvidenceUploadList items={uploadItems} onCancel={cancelUpload} onRetry={retryUpload} />
        </section>

        {/* Inventaire des preuves et suivi d'ingestion */}
        <section aria-labelledby="evidence-inventory-heading" className="space-y-2 pt-2">
          <h2 id="evidence-inventory-heading" className="sr-only">
            Inventaire des preuves scellées
          </h2>
          <EvidenceTable
            caseId={safeCaseId}
            evidences={evidences}
            total={evidenceTotal}
            isLoading={isEvidenceLoading}
            isFetching={isEvidenceFetching}
            isError={isEvidenceError}
            error={evidenceError}
            isForbidden={isEvidenceForbidden}
            isNetworkCutoff={isNetworkCutoff}
            onRefetch={refetchEvidences}
            onRetryConnection={retryConnection}
            onSelectEvidence={handleOpenEvidence}
          />
        </section>
      </div>

      {/* Notification d'accès refusé (403) sur la consultation unitaire d'une preuve */}
      {accessDeniedToast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-lg border border-critical bg-surface px-4 py-3 text-primary"
          data-testid="evidence-access-denied-toast"
        >
          <Ban
            className="mt-0.5 h-4 w-4 shrink-0 text-critical"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <p className="text-small text-primary">{accessDeniedToast}</p>
          <button
            type="button"
            onClick={() => setAccessDeniedToast(null)}
            className="rounded-sm p-0.5 text-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-text"
            aria-label="Fermer la notification d’accès refusé"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Panneau latéral d'inspection détaillée d'une preuve */}
      <EvidenceDetailDrawer
        isOpen={Boolean(evidenceId)}
        caseId={safeCaseId}
        evidenceId={evidenceId}
        onClose={handleCloseDrawer}
        onForbidden={handleDrawerForbidden}
      />
    </div>
  )
}
